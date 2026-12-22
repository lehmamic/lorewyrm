import { join } from 'node:path';

import { type AgentAccess, AgentFileAccess, AgentId } from '../../../preload/agent-api';
import {
  type AdapterDependencies,
  type AgentAdapter,
  type AgentLaunch,
  appServerName,
  instructionEntries,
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
import { confinedProgram, inSandbox, listedWorkspace, readableSkills } from '../sandbox';
import type { SessionFolder } from '../session-folders';
import { antigravityEnvironment, linkLogin } from './antigravity-login';

const agentName = 'lorewyrm';
const pluginName = 'lorewyrm';
const jobPrompt = 'Do the task described in your instructions.';

const failurePatterns = {
  login: /authentication (?:failed|required)|not (?:logged|signed) in|UNAUTHENTICATED|invalid_grant/i,
  usedUp: /RESOURCE_EXHAUSTED|exhausted your capacity|quota reached/i,
};

const readingTools = ['read_file', 'find_by_name', 'grep_search', 'list_dir'];
const fileTools: Record<AgentFileAccess, string[]> = {
  off: [],
  read: readingTools,
  write: [...readingTools, 'edit_file', 'write_file'],
};
const webTools = ['search_web', 'read_url_content'];

const deniedPermissions = (
  { privatePaths, readOnlyPaths, workspace }: SessionFolder,
  login: string,
  { files, hasWeb }: AgentAccess,
) => [
  'command(*)',
  ...(hasWeb ? [] : ['read_url(*)', 'execute_url(*)']),
  ...[...privatePaths, login].map((path) => `read_file(${path})`),
  ...(files === AgentFileAccess.Write
    ? [...privatePaths, ...readOnlyPaths, login, ...instructionEntries.map((name) => join(workspace, name))].map(
        (path) => `write_file(${path})`,
      )
    : ['write_file(*)']),
];

const agentFile = (instructions: string, { files, hasWeb }: AgentAccess) =>
  [
    '---',
    `name: ${agentName}`,
    'description: Lorewyrm Studio',
    'mainAgent: true',
    'subagent: false',
    `tools: [${[...fileTools[files], ...(hasWeb ? webTools : [])].join(', ')}]`,
    '---',
    instructions,
    '',
  ].join('\n');

export function createAntigravityAdapter(
  { platform, home, environment }: AdapterDependencies,
  loginHome: string,
): AgentAdapter {
  async function launch(
    request: SessionRequest | JobRequest,
    {
      instructions,
      args,
      access,
      allowed,
      hasSkills,
    }: { instructions: string; args: string[]; access: AgentAccess; allowed: string[]; hasSkills: boolean },
  ): Promise<AgentLaunch> {
    const { folder, mcp } = request;
    const hasFiles = access.files !== AgentFileAccess.Off;
    if (!hasFiles && platform !== 'darwin') {
      throw new Error('Antigravity works without files only in the macOS sandbox.');
    }
    const configuration = join(folder.root, 'agent');
    const plugin = join(configuration, '.agents', 'plugins', pluginName);
    const settings = join(folder.root, 'settings.json');
    const login = await linkLogin(loginHome, folder.home);
    await writePrivateFile(
      join(plugin, 'plugin.json'),
      JSON.stringify({ name: pluginName, version: '1.0.0', description: 'Lorewyrm Studio' }),
    );
    await writePrivateFile(
      join(plugin, 'mcp_config.json'),
      JSON.stringify({
        mcpServers: Object.fromEntries(
          mcpServersOf(mcp).map(({ name, url, secret }) => [
            name,
            { url, headers: { Authorization: `Bearer ${secret}` } },
          ]),
        ),
      }),
    );
    await writePrivateFile(join(plugin, 'agents', `${agentName}.md`), agentFile(instructions, access));
    await writePrivateFile(
      settings,
      JSON.stringify({
        // Empty is the mode that asks, without it Antigravity may start in its automatic mode
        agentMode: '',
        toolPermission: 'request-review',
        permissions: { allow: allowed, deny: deniedPermissions(folder, login, access) },
      }),
    );
    const all = [
      '--no-server',
      '--add-dir',
      configuration,
      '--agent',
      agentName,
      '--settings',
      settings,
      ...(request.model ? ['--model', request.model] : []),
      ...args,
    ];
    const own = {
      ...antigravityEnvironment(folder.home),
      AGY_CLI_DISABLE_AUTO_UPDATE: 'true',
    };
    if (hasFiles) {
      return { file: request.program, args: all, cwd: folder.workspace, env: { ...environment(), ...own } };
    }
    const command = inSandbox(
      confinedProgram(request.program, home),
      [
        listedWorkspace(folder.workspace),
        ...(hasSkills ? [readableSkills(folder.workspace)] : []),
        { name: 'LOGIN', path: login, kind: 'file' },
        { name: 'SESSION', path: folder.root, kind: 'folder', isWritable: true },
      ],
      all,
    );
    return {
      ...command,
      cwd: folder.workspace,
      env: { ...isolatedEnvironment(environment()), ...own, TMPDIR: folder.temporary },
    };
  }

  function session(request: SessionRequest, conversation: string[]) {
    const hasFiles = request.access.files !== AgentFileAccess.Off;
    return launch(request, {
      // The session has a home folder of its own, so ~ leads the agent nowhere
      instructions: hasFiles
        ? `${request.instructions}\n\nThe home folder of the person is ${home}.`
        : request.instructions,
      access: request.access,
      hasSkills: true,
      allowed: request.mcp.appUrl ? [`mcp(${pluginName}_${appServerName}/*)`] : [],
      args: [...(hasFiles ? ['--sandbox'] : []), ...conversation],
    });
  }

  return {
    id: AgentId.Antigravity,
    supports: ({ files }) => files !== AgentFileAccess.Off || platform === 'darwin',
    startSession: (request) => session(request, request.prompt ? [`--prompt-interactive=${request.prompt}`] : []),
    resumeSession: (request) => session(request, ['--continue']),
    job: (request) =>
      launch(request, {
        instructions: `${request.instructions}\n\n# Task\n\n${request.prompt}`,
        access: noAccess,
        hasSkills: false,
        allowed: request.mcp ? [`mcp(${pluginName}_${mcpServerName}/*)`] : [],
        args: ['--disable-slash-commands', '--output-format', 'stream-json', `-p=${jobPrompt}`],
      }),
    readJob({ out, error }) {
      const events = out
        .split('\n')
        .map(parseObject)
        .filter((event) => event !== null);
      const result = objectOf(events.find(({ event }) => event === 'result')?.result);
      const steps = new Map<unknown, string>();
      for (const step of events.map(({ step_update: update }) => objectOf(update))) {
        if (step.step_type === 'agent_response') {
          steps.set(step.step_index, (steps.get(step.step_index) ?? '') + textOf(step.text_delta));
        }
      }
      const text = [...steps.values()]
        .filter((step) => step.trim())
        .at(-1)
        ?.trim();
      return result.status === 'SUCCESS' && text
        ? { text, failure: null }
        : failedReply(`${textOf(result.error)}\n${error}`, failurePatterns);
    },
  };
}
