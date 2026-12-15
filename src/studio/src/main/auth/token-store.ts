import { existsSync } from 'node:fs';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { app, safeStorage } from 'electron';

import type { TokenSet } from './token-set';

const tokenFile = () => join(app.getPath('userData'), 'session.bin');

export async function loadTokens(): Promise<TokenSet | null> {
  if (!safeStorage.isEncryptionAvailable() || !existsSync(tokenFile())) {
    return null;
  }

  try {
    const decrypted = safeStorage.decryptString(await readFile(tokenFile()));
    return JSON.parse(decrypted) as TokenSet;
  } catch {
    await clearTokens();
    return null;
  }
}

export async function saveTokens(tokens: TokenSet): Promise<void> {
  if (!safeStorage.isEncryptionAvailable()) {
    return;
  }
  await writeFile(tokenFile(), safeStorage.encryptString(JSON.stringify(tokens)), { mode: 0o600 });
}

export async function clearTokens(): Promise<void> {
  await rm(tokenFile(), { force: true });
}
