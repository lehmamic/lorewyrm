import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import type { PluginBundle } from '../v1/contract';
import type { GoldenCase, PluginManifest, PluginPack } from '../v1/schema-types';

export type PluginDirectory = { directory: string; bundle: PluginBundle; golden: GoldenCase[] };

export const repositoryRoot = resolve(import.meta.dirname, '../../../../..');

export const pluginRoots = ['src/systems', 'src/packages/plugin-api/fixtures/plugins'];

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

export function readPluginDirectory(directory: string): PluginDirectory {
  const dist = join(directory, 'dist');
  if (!existsSync(join(dist, 'system.js'))) {
    throw new Error(`${directory} has no built bundle, run npm run build:systems.`);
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
  };
}

export function findPluginDirectories(): PluginDirectory[] {
  const directories = pluginRoots.flatMap((root) => {
    const absolute = join(repositoryRoot, root);
    return existsSync(absolute)
      ? readdirSync(absolute, { withFileTypes: true })
          .filter((entry) => entry.isDirectory() && existsSync(join(absolute, entry.name, 'manifest.json')))
          .map((entry) => join(absolute, entry.name))
      : [];
  });
  if (directories.length === 0) {
    throw new Error('No rule system plugins found.');
  }
  return directories.map(readPluginDirectory);
}
