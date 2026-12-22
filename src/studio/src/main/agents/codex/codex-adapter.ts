import { readdir, realpath, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { type AgentAccess, AgentEffort, AgentFailure, AgentFileAccess, AgentId } from '../../../preload/agent-api';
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
import { noAccess } from '../agent-settings';
import { isolatedEnvironment } from '../isolated-environment';
import { failedReply } from '../job-failure';
import { objectOf, parseObject, textOf } from '../json-fields';
import { writePrivateFile } from '../json-file';
import { linkFolder } from '../link-folder';
import { confinedProgram, inSandbox, listedWorkspace, readableSkills, type SandboxPlace } from '../sandbox';
import { isSessionId } from '../session-folders';
import { findConversation, sessionMark } from './codex-conversations';
import { nativeCodex } from './native-codex';
import { findPersonalSkills } from './personal-skills';

const secretVariable = 'LOREWYRM_AGENT_SECRET';
const toolHost = 'codex-code-mode-host';

const toolFeatures = [
  'shell_tool',
  'unified_exec',
  'view_image',
  'image_generation',
  'multi_agent',
  'goals',
  'js_repl',
  'code_mode',
];

const foreignFeatures = [
  'apps',
  'plugins',
  'remote_plugin',
  'hooks',
  'memories',
  'tool_suggest',
  'browser_use',
  'computer_use',
  'in_app_browser',
];

const readOnlyApprovals = {
  'approval_policy.granular.sandbox_approval': false,
  'approval_policy.granular.rules': false,
  'approval_policy.granular.request_permissions': false,
  'approval_policy.granular.skill_approval': false,
  'approval_policy.granular.mcp_elicitations': true,
};

const profileSuffix = '.config.toml';

const efforts: Record<AgentEffort, string> = { low: 'low', normal: 'medium', high: 'high' };

const failurePatterns = {
  login: /not logged in|log out and sign in again|401 unauthorized/i,
  usedUp: /usage limit|spend limit/i,
};

type ConfigurationValue = string | number | boolean | readonly string[];

// Literal TOML strings need no double quotes, which a Windows command file would not survive
function toToml(value: ConfigurationValue): string {
  if (typeof value === 'object') {
    return `[${value.map(toToml).join(',')}]`;
  }
  if (typeof value !== 'string') {
    return String(value);
  }
  if (/['\r\n]/.test(value)) {
    throw new Error('This value cannot be passed to Codex.');
  }
  return `'${value}'`;
}

// JSON leaves the delete character as it is, TOML refuses it
const toBasicString = (text: string) => JSON.stringify(text).replaceAll('\u007f', '\\u007f');

const hiddenSkill = (file: string) => `[[skills.config]]\npath = ${toBasicString(file)}\nenabled = false\n`;

const configurationArguments = (configuration: Record<string, ConfigurationValue>): string[] =>
  Object.entries(configuration).flatMap(([name, value]) => ['-c', `${name}=${toToml(value)}`]);

const switchedOff = (features: readonly string[]) =>
  Object.fromEntries(features.map((name) => [`features.${name}`, false]));

function configurationOf(request: SessionRequest | JobRequest, { files, hasWeb }: AgentAccess) {
  return {
    web_search: hasWeb ? 'live' : 'disabled',
    'analytics.enabled': false,
    check_for_update_on_startup: false,
    cli_auth_credentials_store: 'file',
    sqlite_home: request.folder.state,
    log_dir: request.folder.state,
    ...switchedOff(foreignFeatures),
    ...(files === AgentFileAccess.Off ? switchedOff(toolFeatures) : {}),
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
  async function confined(
    request: SessionRequest | JobRequest,
    args: string[],
    places: readonly SandboxPlace[] = [],
  ): Promise<AgentLaunch> {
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
        listedWorkspace(folder.workspace),
        { name: 'LOGIN', path: login, kind: 'folder', isWritable: true },
        { name: 'TOOL_HOST', path: join(dirname(program.file), toolHost), kind: 'file', isProgram: true },
        ...places,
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
    const { access, sessionId, instructions } = request;
    const profile = `${instructions}\n\n${sessionMark(sessionId)}`;
    const isConfined = access.files === AgentFileAccess.Off;
    // In the sandbox the session has a home of its own, without skills of the person
    const personalSkills = isConfined ? [] : await findPersonalSkills(home, request.folder.workspace);
    await writePrivateFile(
      join(loginHome, `${sessionId}${profileSuffix}`),
      [`developer_instructions = ${toBasicString(profile)}\n`, ...personalSkills.map(hiddenSkill)].join('\n'),
    );
    const args = [
      ...conversation,
      '--no-daemon',
      '--profile',
      sessionId,
      '--sandbox',
      access.files === AgentFileAccess.Write ? 'workspace-write' : 'read-only',
      ...(access.files === AgentFileAccess.Write ? ['--ask-for-approval', 'on-request'] : []),
      ...(request.model ? ['--model', request.model] : []),
      ...configurationArguments({
        ...configurationOf(request, access),
        ...(access.files === AgentFileAccess.Read ? readOnlyApprovals : {}),
        'sandbox_workspace_write.network_access': false,
        project_doc_max_bytes: 0,
        project_root_markers: [],
        'skills.bundled.enabled': false,
      }),
      ...(prompt ? ['--', prompt] : []),
    ];
    if (isConfined) {
      const skills = readableSkills(request.folder.workspace);
      // Without an execution environment Codex looks for skills only in the home folder, not in the working folder
      await linkFolder(join(request.folder.home, '.agents', 'skills'), skills.path);
      return confined(request, args, [skills]);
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
    supports: ({ files }) => files !== AgentFileAccess.Off || platform === 'darwin',
    startSession: (request) => session(request, [], request.prompt),
    async resumeSession(request) {
      if (request.folder.workspace.startsWith(request.folder.root)) {
        return session(request, ['resume', '--last']);
      }
      // Never --last here: in the shared workspace it would open the conversation of another session
      const conversation = await findConversation(loginHome, request.sessionId);
      return session(request, conversation ? ['resume', conversation] : []);
    },
    async keepOnly(ids) {
      const files = await readdir(loginHome).catch(() => []);
      const isStale = (file: string) => {
        const id = file.slice(0, -profileSuffix.length);
        return file.endsWith(profileSuffix) && isSessionId(id) && !ids.includes(id);
      };
      await Promise.all(files.filter(isStale).map((file) => rm(join(loginHome, file), { force: true })));
    },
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
          ...configurationOf(request, noAccess),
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
