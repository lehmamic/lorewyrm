import { realpath } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { AgentAccess, AgentEffort, AgentFailure, AgentId } from '../../../preload/agent-api';
import {
  type AdapterDependencies,
  type AgentAdapter,
  type AgentLaunch,
  appServerName,
  type JobRequest,
  mcpServerName,
  mcpServersOf,
  type SessionRequest,
} from '../agent-adapter';
import { isolatedEnvironment } from '../isolated-environment';
import { failedReply } from '../job-failure';
import { objectOf, parseObject, textOf } from '../json-fields';
import { writePrivateFile } from '../json-file';
import { confinedProgram, inSandbox } from '../sandbox';
import { nativeCodex } from './native-codex';

const secretVariable = 'LOREWYRM_AGENT_SECRET';
const toolHost = 'codex-code-mode-host';

const toolFeatures = [
  'shell_tool',
  'unified_exec',
  'view_image',
  'image_generation',
  'multi_agent',
  'apps',
  'plugins',
  'remote_plugin',
  'hooks',
  'memories',
  'goals',
  'tool_suggest',
  'browser_use',
  'computer_use',
  'in_app_browser',
  'js_repl',
  'code_mode',
];

const efforts: Record<AgentEffort, string> = { low: 'low', normal: 'medium', high: 'high' };

const failurePatterns = {
  login: /not logged in|log out and sign in again|401 unauthorized/i,
  usedUp: /usage limit|spend limit/i,
};

type ConfigurationValue = string | number | boolean;

// Literal TOML strings need no double quotes, which a Windows command file would not survive
function toToml(value: ConfigurationValue): string {
  if (typeof value !== 'string') {
    return String(value);
  }
  if (/['\r\n]/.test(value)) {
    throw new Error('This value cannot be passed to Codex.');
  }
  return `'${value}'`;
}

const configurationArguments = (configuration: Record<string, ConfigurationValue>): string[] =>
  Object.entries(configuration).flatMap(([name, value]) => ['-c', `${name}=${toToml(value)}`]);

function configurationOf(request: SessionRequest | JobRequest, hasFiles: boolean) {
  return {
    web_search: 'disabled',
    'analytics.enabled': false,
    check_for_update_on_startup: false,
    cli_auth_credentials_store: 'file',
    sqlite_home: request.folder.state,
    log_dir: request.folder.state,
    ...(hasFiles ? {} : Object.fromEntries(toolFeatures.map((name) => [`features.${name}`, false]))),
    ...(request.effort ? { model_reasoning_effort: efforts[request.effort] } : {}),
    ...Object.fromEntries(
      mcpServersOf(request.mcp).flatMap(({ name, url }) => [
        [`mcp_servers.${name}.url`, url],
        [`mcp_servers.${name}.bearer_token_env_var`, secretVariable],
      ]),
    ),
    ...(request.mcp?.appUrl ? { [`mcp_servers.${appServerName}.default_tools_approval_mode`]: 'approve' } : {}),
  };
}

export function createCodexAdapter(
  { platform, home, environment }: AdapterDependencies,
  loginHome: string,
): AgentAdapter {
  async function confined(request: SessionRequest | JobRequest, args: string[]): Promise<AgentLaunch> {
    if (platform !== 'darwin') {
      throw new Error('Codex works without files only in the macOS sandbox.');
    }
    const { folder, mcp } = request;
    const program = confinedProgram(request.program, home, nativeCodex);
    const login = await realpath(loginHome);
    const command = inSandbox(
      program,
      [
        { name: 'SESSION', path: folder.root, kind: 'folder', isWritable: true },
        { name: 'LOGIN', path: login, kind: 'folder', isWritable: true },
        { name: 'TOOL_HOST', path: join(dirname(program.file), toolHost), kind: 'file', isProgram: true },
      ],
      args,
    );
    return {
      ...command,
      cwd: folder.workspace,
      env: {
        ...isolatedEnvironment(environment()),
        HOME: folder.home,
        TMPDIR: folder.temporary,
        CODEX_HOME: login,
        // Without an execution environment Codex has no place where a command could run
        CODEX_EXEC_SERVER_URL: 'none',
        ...(mcp ? { [secretVariable]: mcp.secret } : {}),
      },
    };
  }

  async function session(request: SessionRequest, conversation: string[], prompt?: string): Promise<AgentLaunch> {
    const hasFiles = request.access === AgentAccess.Files;
    await writePrivateFile(join(request.folder.workspace, 'AGENTS.md'), request.instructions);
    const args = [
      ...conversation,
      '--no-daemon',
      '--sandbox',
      hasFiles ? 'workspace-write' : 'read-only',
      ...(hasFiles ? ['--ask-for-approval', 'on-request'] : []),
      ...(request.model ? ['--model', request.model] : []),
      ...configurationArguments(configurationOf(request, hasFiles)),
      ...(prompt ? ['--', prompt] : []),
    ];
    if (!hasFiles) {
      return confined(request, args);
    }
    return {
      file: request.program,
      args,
      cwd: request.folder.workspace,
      env: { ...environment(), CODEX_HOME: loginHome, [secretVariable]: request.mcp.secret },
    };
  }

  return {
    id: AgentId.Codex,
    supports: (access) => access === AgentAccess.Files || platform === 'darwin',
    startSession: (request) => session(request, [], request.prompt),
    resumeSession: (request) => session(request, ['resume', '--last']),
    async job(request) {
      await writePrivateFile(join(request.folder.workspace, 'AGENTS.md'), request.instructions);
      const launch = await confined(request, [
        'exec',
        '--json',
        '--ephemeral',
        '--skip-git-repo-check',
        '--ignore-user-config',
        '--sandbox',
        'read-only',
        ...(request.model ? ['--model', request.model] : []),
        ...configurationArguments({
          ...configurationOf(request, false),
          ...(request.mcp ? { [`mcp_servers.${mcpServerName}.default_tools_approval_mode`]: 'approve' } : {}),
        }),
        '-',
      ]);
      return { ...launch, stdin: request.prompt };
    },
    readJob({ code, out, error }) {
      const events = out
        .split('\n')
        .map(parseObject)
        .filter((event) => event !== null);
      const items = events.filter(({ type }) => type === 'item.completed').map(({ item }) => objectOf(item));
      const text = textOf(items.filter(({ type }) => type === 'agent_message').at(-1)?.text).trim();
      const problems = events
        .filter(({ type }) => type === 'turn.failed' || type === 'error')
        .map((event) => JSON.stringify(event));
      if (code === 0 && text && !events.some(({ type }) => type === 'turn.failed')) {
        return { text, failure: null };
      }
      return code === 0 && problems.length === 0
        ? { text: null, failure: AgentFailure.Failed }
        : failedReply(`${problems.join('\n')}\n${error}`, failurePatterns);
    },
  };
}
