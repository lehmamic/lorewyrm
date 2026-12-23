import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { PluginBundle } from '../v1/contract.ts';
import type { GoldenCase, PluginManifest, PluginPack } from '../v1/schema-types.ts';
import { type CharacterSnapshot, readCharacterSnapshots } from './migrations.ts';

export type PluginDirectory = {
  directory: string;
  bundle: PluginBundle;
  golden: GoldenCase[];
  snapshots: CharacterSnapshot[];
};

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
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
    golden: existsSync(golden) ? readJson<GoldenCase[]>(golden) : [],
    snapshots: readCharacterSnapshots(directory),
  };
}
