import { copyFileSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { completeEntries, type ContentPack } from '@lorewyrm/plugin-api';

import { srdEntries } from '../plugin/build-plugin.ts';
import { readJson } from '../read-json.ts';

const packFile = 'pack.json';

export function withCompletedPack<T>(
  packDirectory: string,
  pluginDirectory: string,
  action: (directory: string) => T,
): T {
  const srd = srdEntries(pluginDirectory);
  if (srd.length === 0) {
    return action(packDirectory);
  }

  const directory = mkdtempSync(join(tmpdir(), 'lorewyrm-pack-'));
  try {
    for (const item of readdirSync(packDirectory, { withFileTypes: true }).filter(({ name }) => name !== packFile)) {
      const [from, to] = [join(packDirectory, item.name), join(directory, item.name)];
      if (item.isDirectory()) {
        symlinkSync(from, to, 'junction');
      } else {
        copyFileSync(from, to);
      }
    }
    const pack = readJson<ContentPack>(join(packDirectory, packFile));
    const entries = completeEntries({ entries: pack.entries, sources: pack.manifest.sources }, srd);
    writeFileSync(join(directory, packFile), JSON.stringify({ ...pack, entries }));
    return action(directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
