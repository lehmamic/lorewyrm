import { access, readdir } from 'node:fs/promises';
import { join } from 'node:path';

import { type AgentAccess, AgentEffort, AgentFailure, AgentFileAccess, AgentId } from '../../../preload/agent-api';
import {
  type AdapterDependencies,
  type AgentAdapter,
  appServerName,
  instructionEntries,
  type JobRequest,
  type McpAccess,
  mcpServerName,
  mcpServersOf,
  type SessionRequest,
} from '../agent-adapter';
import { noAccess } from '../agent-settings';
import { failedReply } from '../job-failure';
import { firstObjectIn, textOf } from '../json-fields';
import { writePrivateFile } from '../json-file';

const fileTools: Record<AgentFileAccess, string[]> = {
  off: [],
  read: ['Read', 'Glob', 'Grep'],
  write: ['Read', 'Glob', 'Grep', 'Write', 'Edit'],
};
const webTools = ['WebSearch', 'WebFetch'];
const readTools = ['get', 'list', 'search', 'describe', 'rate', 'check']
  .map((verb) => `mcp__${mcpServerName}__${verb}_*`)
  .join(',');

const efforts: Record<AgentEffort, string> = { low: 'low', normal: 'medium', high: 'high' };

const failurePatterns = {
  login: /not logged in|please run \/login|invalid api key|oauth token[^\n]*expired|authentication_error/i,
  usedUp: /\b(?:hit|reached) your [^\n.]{0,60}\blimit\b|usage limit reached|credit balance is too low/i,
};

const mcpConfiguration = (mcp: McpAccess | undefined) =>
  JSON.stringify({
    mcpServers: Object.fromEntries(
      mcpServersOf(mcp).map(({ name, url, secret }) => [
        name,
        { type: 'http', url, headers: { Authorization: `Bearer ${secret}` } },
      ]),
    ),
  });

const rulePath = (path: string) =>
  `/${path.replace(/^([a-z]):/i, (_, drive: string) => `/${drive.toLowerCase()}`).replaceAll('\\', '/')}`;

const denied = (tool: string, path: string) => [`${tool}(${rulePath(path)})`, `${tool}(${rulePath(path)}/**)`];

const settingsOf = ({ folder }: SessionRequest | JobRequest) => ({
  disableAllHooks: true,
  autoMemoryEnabled: false,
  disableClaudeAiConnectors: true,
  permissions: {
    deny: [
      ...folder.privatePaths.flatMap((path) => [...denied('Read', path), ...denied('Edit', path)]),
      ...instructionEntries.flatMap((name) => denied('Edit', join(folder.workspace, name))),
    ],
  },
});

async function commonArguments(
  request: SessionRequest | JobRequest,
  { files, hasWeb }: AgentAccess,
): Promise<string[]> {
  const mcpFile = join(request.folder.root, 'mcp.json');
  const settingsFile = join(request.folder.root, 'settings.json');
  await writePrivateFile(mcpFile, mcpConfiguration(request.mcp));
  await writePrivateFile(settingsFile, JSON.stringify(settingsOf(request)));
  await writePrivateFile(join(request.folder.root, 'instructions.md'), request.instructions);
  return [
    // It would confine the file tools to the working folder
    ...(files === AgentFileAccess.Off ? ['--restricted'] : []),
    `--tools=${[...fileTools[files], ...(hasWeb ? webTools : [])].join(',')}`,
    '--setting-sources=',
    `--settings=${settingsFile}`,
    '--strict-mcp-config',
    `--mcp-config=${mcpFile}`,
    ...(request.model ? ['--model', request.model] : []),
    ...(request.effort ? ['--effort', efforts[request.effort]] : []),
  ];
}

async function hasConversation(configuration: string, sessionId: string): Promise<boolean> {
  const projects = join(configuration, 'projects');
  const folders = await readdir(projects).catch(() => []);
  const found = await Promise.all(
    folders.map((folder) =>
      access(join(projects, folder, `${sessionId}.jsonl`)).then(
        () => true,
        () => false,
      ),
    ),
  );
  return found.includes(true);
}

export function createClaudeAdapter({ environment, home }: AdapterDependencies): AgentAdapter {
  const isolated = () => ({ ...environment(), CLAUDE_CODE_DISABLE_CLAUDE_MDS: '1' });

  async function session(request: SessionRequest, conversation: string[]) {
    const args = [
      ...conversation,
      ...(await commonArguments(request, request.access)),
      '--permission-mode',
      'manual',
      `--allowedTools=${readTools}${request.mcp.appUrl ? `,mcp__${appServerName}` : ''}`,
      '--append-system-prompt-file',
      join(request.folder.root, 'instructions.md'),
      ...(request.prompt ? ['--', request.prompt] : []),
    ];
    return { file: request.program, args, cwd: request.folder.workspace, env: isolated() };
  }

  return {
    id: AgentId.Claude,
    supports: () => true,
    startSession: (request) => session(request, ['--session-id', request.sessionId]),
    async resumeSession(request) {
      const configuration = environment().CLAUDE_CONFIG_DIR ?? join(home, '.claude');
      const isKnown = await hasConversation(configuration, request.sessionId);
      return session(request, [isKnown ? '--resume' : '--session-id', request.sessionId]);
    },
    async job(request) {
      const args = [
        '--print',
        '--output-format',
        'json',
        '--no-session-persistence',
        ...(await commonArguments(request, noAccess)),
        ...(request.mcp ? [`--allowedTools=mcp__${mcpServerName}`] : []),
        '--system-prompt-file',
        join(request.folder.root, 'instructions.md'),
      ];
      return {
        file: request.program,
        args,
        cwd: request.folder.workspace,
        env: isolated(),
        stdin: request.prompt,
      };
    },
    readJob({ code, out, error }) {
      const answer = firstObjectIn(out);
      const text = textOf(answer?.result).trim();
      if (code === 0 && text && answer?.is_error !== true) {
        return { text, failure: null };
      }
      return code === 0 && !answer
        ? { text: null, failure: AgentFailure.Failed }
        : failedReply(`${text}\n${error}\n${out}`, failurePatterns);
    },
  };
}
