import { existsSync } from 'node:fs';
import { mkdir, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { ownerOnlyFile, ownerOnlyFolder } from '../json-file';

const token = join('.gemini', 'antigravity-cli', 'antigravity-oauth-token-unified');
// Antigravity reads its login from the file only when this empty file lies next to it
const marker = `${token}-session`;

export const antigravityEnvironment = (home: string): Record<string, string> => ({
  HOME: home,
  USERPROFILE: home,
  AGY_CLI_FORCE_FILE_TOKEN_STORAGE: 'true',
});

async function writeMarker(home: string): Promise<void> {
  await writeFile(join(home, marker), '', { mode: ownerOnlyFile });
}

export async function prepareLoginHome(home: string): Promise<void> {
  await mkdir(home, { recursive: true, mode: ownerOnlyFolder });
  if (existsSync(join(home, token))) {
    await writeMarker(home);
  }
}

export async function linkLogin(loginHome: string, sessionHome: string): Promise<string> {
  const source = await realpath(join(loginHome, token));
  const link = join(sessionHome, token);
  await mkdir(dirname(link), { recursive: true, mode: ownerOnlyFolder });
  await rm(link, { force: true });
  await symlink(source, link);
  await writeMarker(sessionHome);
  return source;
}
