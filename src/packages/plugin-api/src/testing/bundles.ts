import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { PluginBundle } from '../v1/contract.ts';
import type { ContentPack, Entry, GoldenCase, PluginManifest, PluginPack } from '../v1/schema-types.ts';
import { type CharacterSnapshot, readCharacterSnapshots } from './migrations.ts';

export type PluginDirectory = {
  directory: string;
  bundle: PluginBundle;
  compendium: Entry[];
  golden: GoldenCase[];
  snapshots: CharacterSnapshot[];
};

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

export function readCompendiumEntries(dist: string): Entry[] {
  const root = join(dist, 'compendium');
  return existsSync(root)
    ? readdirSync(root).flatMap((pack) => readJson<ContentPack>(join(root, pack, 'pack.json')).entries)
    : [];
}

export function readPluginDirectory(directory: string): PluginDirectory {
  const dist = join(directory, 'dist');
  if (!existsSync(join(dist, 'system.js'))) {
    throw new Error(`${directory} has no built bundle in dist/, build the plugin first.`);
  }
  const golden = join(directory, 'golden.json');
  return {
    directory,
    bundle: {
      manifest: readJson<PluginManifest>(join(dist, 'manifest.json')),
      script: readFileSync(join(dist, 'system.js'), 'utf8'),
      pack: readJson<PluginPack>(join(dist, 'pack.json')),
    },
    compendium: readCompendiumEntries(dist),
    golden: existsSync(golden) ? readJson<GoldenCase[]>(golden) : [],
    snapshots: readCharacterSnapshots(directory),
  };
}
