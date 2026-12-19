import { join } from 'node:path';

import { AgentAccess, AgentId } from '../../../preload/agent-api';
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
import { antigravityEnvironment, linkLogin } from './antigravity-login';

const agentName = 'lorewyrm';
const pluginName = 'lorewyrm';
const jobPrompt = 'Do the task described in your instructions.';

const failurePatterns = {
  login: /authentication (?:failed|required)|not (?:logged|signed) in|UNAUTHENTICATED|invalid_grant/i,
  usedUp: /RESOURCE_EXHAUSTED|exhausted your capacity|quota reached/i,
};

const agentFile = (instructions: string, hasFiles: boolean) =>
  [
    '---',
    `name: ${agentName}`,
    'description: Lorewyrm Studio',
    'mainAgent: true',
    'subagent: false',
    ...(hasFiles ? [] : ['tools: []']),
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
      hasFiles,
      allowed,
    }: { instructions: string; args: string[]; hasFiles: boolean; allowed: string[] },
  ): Promise<AgentLaunch> {
    const { folder, mcp } = request;
    if (!hasFiles && platform !== 'darwin') {
      throw new Error('Antigravity works without files only in the macOS sandbox.');
    }
    const configuration = join(folder.root, 'agent');
    const plugin = join(configuration, '.agents', 'plugins', pluginName);
    const settings = join(folder.root, 'settings.json');
    const login = await linkLogin(loginHome, folder.home);
    const privatePaths = [configuration, folder.home, folder.state, settings, login];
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
    await writePrivateFile(join(plugin, 'agents', `${agentName}.md`), agentFile(instructions, hasFiles));
    await writePrivateFile(
      settings,
      JSON.stringify({
        permissions: { allow: allowed, deny: privatePaths.map((path) => `read_file(${path})`) },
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
    const hasFiles = request.access === AgentAccess.Files;
    return launch(request, {
      instructions: request.instructions,
      hasFiles,
      allowed: request.mcp.appUrl ? [`mcp(${pluginName}_${appServerName}/*)`] : [],
      args: [...(hasFiles ? ['--sandbox'] : []), ...conversation],
    });
  }

  return {
    id: AgentId.Antigravity,
    supports: (access) => access === AgentAccess.Files || platform === 'darwin',
    startSession: (request) => session(request, request.prompt ? [`--prompt-interactive=${request.prompt}`] : []),
    resumeSession: (request) => session(request, ['--continue']),
    job: (request) =>
      launch(request, {
        instructions: `${request.instructions}\n\n# Task\n\n${request.prompt}`,
        hasFiles: false,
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
