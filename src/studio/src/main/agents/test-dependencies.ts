import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach } from 'vitest';

import type { AgentAccess } from '../../preload/agent-api';
import type { SessionRequest } from './agent-adapter';
import type { Programs, RunResult } from './programs';
import { SessionFolders } from './session-folders';

export const fullAccess: AgentAccess = { files: 'write', hasWeb: false };

export const sessionId = '0b0f7c1e-6d2a-4b7e-9f60-2f3a4c5d6e7f';

export async function temporaryFolder(): Promise<string> {
  const folder = await realpath(await mkdtemp(join(tmpdir(), 'studio-agents-')));
  afterEach(() => rm(folder, { recursive: true, force: true }));
  return folder;
}

export const answer = (out: string, code: number | null = 0): RunResult => ({ code, out, error: '' });

export function fakePrograms(
  answers: Record<string, RunResult>,
  {
    path = '/opt/tools/agent',
    platform = 'darwin' as NodeJS.Platform,
  }: { path?: string | null; platform?: NodeJS.Platform } = {},
): Programs {
  return {
    platform,
    which: () => path ?? undefined,
    environment: () => ({ PATH: '/opt/tools' }),
    run: (_file, args) => Promise.resolve(answers[args.join(' ')] ?? answer('', 1)),
  };
}

export const sessionFolders = (root: string) =>
  new SessionFolders(join(root, 'agents', 'sessions'), join(root, 'workspace'));

export async function sessionRequest(root: string, changes: Partial<SessionRequest> = {}): Promise<SessionRequest> {
  return {
    sessionId,
    program: '/opt/tools/agent',
    folder: await sessionFolders(root).open(sessionId),
    access: fullAccess,
    instructions: 'Write like an author.',
    mcp: { url: 'http://127.0.0.1:5000/mcp', appUrl: 'http://127.0.0.1:5000/app', secret: 'top-secret' },
    ...changes,
  };
}
