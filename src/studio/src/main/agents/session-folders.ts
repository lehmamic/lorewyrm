import { chmod, mkdir, readdir, realpath, rm } from 'node:fs/promises';
import { join } from 'node:path';

import { ownerOnlyFolder } from './json-file';

export type SessionFolder = { root: string; workspace: string; home: string; state: string; temporary: string };

const sessionId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const isSessionId = (value: unknown): value is string => typeof value === 'string' && sessionId.test(value);

export class SessionFolders {
  constructor(private readonly root: string) {}

  async open(id: string): Promise<SessionFolder> {
    const root = this.pathOf(id);
    await mkdir(root, { recursive: true, mode: ownerOnlyFolder });
    await chmod(this.root, ownerOnlyFolder);
    const folder = await realpath(root);
    const folders = {
      root: folder,
      workspace: join(folder, 'workspace'),
      home: join(folder, 'home'),
      state: join(folder, 'state'),
      temporary: join(folder, 'tmp'),
    };
    for (const path of [folders.workspace, folders.home, folders.state, folders.temporary]) {
      await mkdir(path, { recursive: true, mode: ownerOnlyFolder });
    }
    return folders;
  }

  async remove(id: string): Promise<void> {
    await rm(this.pathOf(id), { recursive: true, force: true, maxRetries: 3 });
  }

  async keepOnly(ids: readonly string[]): Promise<void> {
    const present = await readdir(this.root).catch(() => []);
    await Promise.all(present.filter((id) => isSessionId(id) && !ids.includes(id)).map((id) => this.remove(id)));
  }

  private pathOf(id: string): string {
    if (!isSessionId(id)) {
      throw new Error('Invalid session id.');
    }
    return join(this.root, id);
  }
}
