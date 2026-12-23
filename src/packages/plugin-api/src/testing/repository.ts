import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { type PluginDirectory, readPluginDirectory } from './bundles.ts';

export { hostileBundles, scriptBundle, testShims } from './fixtures.ts';

export const repositoryRoot = resolve(import.meta.dirname, '../../../../..');

export const pluginRoots = ['src/systems', 'src/packages/plugin-api/fixtures/plugins'];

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
