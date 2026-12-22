import { mkdir, readlink, rm, symlink } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

import { ownerOnlyFolder } from './json-file';

export async function linkFolder(link: string, target: string): Promise<void> {
  const parent = dirname(link);
  await mkdir(parent, { recursive: true, mode: ownerOnlyFolder });
  const current = await readlink(link).catch(() => null);
  if (current === null || resolve(parent, current) !== resolve(target)) {
    await rm(link, { recursive: true, force: true });
    await symlink(target, link, 'junction');
  }
}
