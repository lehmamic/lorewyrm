import { readdir, realpath, stat } from 'node:fs/promises';
import { join } from 'node:path';

import { skillFolders } from '../workspace-skills';

const skillFile = 'SKILL.md';

async function skillFilesIn(skills: string): Promise<Set<string>> {
  const visited = new Set<string>();
  const found = new Set<string>();

  async function visit(path: string): Promise<void> {
    const folder = await realpath(path).catch(() => null);
    if (!folder || visited.has(folder)) {
      return;
    }
    visited.add(folder);
    for (const name of await readdir(folder).catch(() => [])) {
      const entry = join(folder, name);
      if (name === skillFile) {
        found.add(await realpath(entry).catch(() => entry));
      } else if (!name.startsWith('.') && (await isFolder(entry))) {
        await visit(entry);
      }
    }
  }

  await visit(skills);
  return found;
}

// Codex hides a skill only by the real path of its file, and it also finds skills in nested and linked folders
export async function findPersonalSkills(home: string, workspace: string): Promise<string[]> {
  const [personal, shared] = await Promise.all([
    skillFilesIn(join(home, '.agents', 'skills')),
    skillFilesIn(join(workspace, skillFolders.codex)),
  ]);
  return [...personal].filter((file) => !shared.has(file)).sort();
}

const isFolder = (path: string) =>
  stat(path).then(
    (entry) => entry.isDirectory(),
    () => false,
  );
