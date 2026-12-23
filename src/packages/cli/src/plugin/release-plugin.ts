import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { PluginManifest } from '@lorewyrm/plugin-api';

import { displayPath, readJson } from '../read-json.ts';
import { buildAndTestPlugin } from './test-plugin.ts';

export async function releasePlugin(directory: string): Promise<string> {
  const { id, version } = readJson<PluginManifest>(join(directory, 'manifest.json'));
  if (/[-+]/.test(version)) {
    throw new Error(`${id} ${version} is no release version (x.y.z), so it gets no snapshots.`);
  }

  const { snapshots, migrated } = await buildAndTestPlugin(directory);
  const folder = join(directory, 'migrations', 'fixtures', version);
  if (snapshots.length === 0) {
    throw new Error(
      `${id} ${version} has no character snapshots. Put at least one finished character into ${displayPath(folder)}.`,
    );
  }

  const existing = new Set(snapshots.filter((snapshot) => snapshot.version === version).map(({ name }) => name));
  const earlier = migrated.filter((snapshot) => snapshot.version !== version);
  const previous = earlier.at(-1)?.version;
  const missing = earlier.filter((snapshot) => snapshot.version === previous && !existing.has(snapshot.name));
  if (missing.length === 0) {
    return `${id} ${version}: all ${existing.size} snapshots are in ${displayPath(folder)} already`;
  }

  mkdirSync(folder, { recursive: true });
  for (const { name, migrated: character } of missing) {
    writeFileSync(join(folder, `${name}.json`), `${JSON.stringify(character, null, 2)}\n`, { flag: 'wx' });
  }
  return `${id} ${version}: ${missing.length} snapshots written to ${displayPath(folder)}`;
}
