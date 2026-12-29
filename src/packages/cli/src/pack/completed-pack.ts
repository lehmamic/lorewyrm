import {
  copyFileSync,
  mkdtempSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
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
    for (const name of readdirSync(packDirectory).filter((item) => item !== packFile)) {
      const [from, to] = [realpathSync(join(packDirectory, name)), join(directory, name)];
      if (statSync(from).isDirectory()) {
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
