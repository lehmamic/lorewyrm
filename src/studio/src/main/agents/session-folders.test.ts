import { access, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { beforeEach, describe, expect, it } from 'vitest';

import { sessionFolders, sessionId, temporaryFolder } from './test-dependencies';

const otherId = '2222222e-6d2a-4b7e-9f60-2f3a4c5d6e7f';

let root: string;

beforeEach(async () => {
  root = await temporaryFolder();
});

describe('SessionFolders', () => {
  it('shares the workspace and keeps everything else apart', async () => {
    const folders = sessionFolders(root);
    const one = await folders.open(sessionId);
    const other = await folders.open(otherId);

    expect(one.workspace).toBe(join(root, 'workspace'));
    expect(other.workspace).toBe(one.workspace);
    for (const name of ['root', 'home', 'state', 'temporary'] as const) {
      expect(one[name]).not.toBe(other[name]);
    }
    expect(one.privatePaths).toEqual([join(root, 'agents')]);
  });

  it('leaves the shared workspace alone when sessions are removed', async () => {
    const folders = sessionFolders(root);
    const { workspace, root: own } = await folders.open(sessionId);
    await writeFile(join(workspace, 'draft.md'), 'mine');
    await folders.keepOnly([]);

    await expect(access(own)).rejects.toThrow();
    await expect(access(join(workspace, 'draft.md'))).resolves.toBeUndefined();
  });

  it('keeps the folder of a session from before the shared workspace', async () => {
    const own = join(root, 'agents', 'sessions', sessionId, 'workspace');
    await mkdir(own, { recursive: true });
    const folders = sessionFolders(root);
    const other = await folders.open(otherId);
    const { workspace, privatePaths } = await folders.open(sessionId);

    expect(workspace).toBe(own);
    expect(privatePaths).toEqual(
      expect.arrayContaining([
        join(root, 'agents', 'sessions', sessionId, 'mcp.json'),
        join(root, 'agents', 'sessions.json'),
        join(root, 'agents', 'settings.json'),
        other.root,
      ]),
    );
    expect(privatePaths.some((path) => own.startsWith(path))).toBe(false);
  });

  it('gives a job an empty folder of its own', async () => {
    const folder = await sessionFolders(root).openPrivate(sessionId);

    expect(folder.workspace).toBe(join(folder.root, 'workspace'));
    await expect(access(join(root, 'workspace'))).rejects.toThrow();
  });
});
