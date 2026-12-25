import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { type PluginDirectory, readPluginDirectory } from './bundles.ts';
import { toRuleEntry } from './rule-entry.ts';

export { hostileBundles, scriptBundle, testShims } from './fixtures.ts';

export const repositoryRoot = resolve(import.meta.dirname, '../../../../..');

export const pluginRoots = ['src/systems', 'src/packages/plugin-api/fixtures/plugins'];

// A fetched release has only dist/, and keeps its entries in compendium packs.
function readBuiltPlugin(directory: string): PluginDirectory {
  const plugin = readPluginDirectory(directory);
  const golden = join(directory, 'dist/golden.json');
  const { pack } = plugin.bundle;
  return {
    ...plugin,
    bundle: { ...plugin.bundle, pack: { ...pack, entries: [...pack.entries, ...plugin.compendium.map(toRuleEntry)] } },
    golden: existsSync(golden) ? (JSON.parse(readFileSync(golden, 'utf8')) as PluginDirectory['golden']) : [],
  };
}

export function findPluginDirectories(): PluginDirectory[] {
  const directories = pluginRoots.flatMap((root) => {
    const absolute = join(repositoryRoot, root);
    return existsSync(absolute)
      ? readdirSync(absolute, { withFileTypes: true })
          .filter(
            (entry) =>
              entry.isDirectory() &&
              ['manifest.json', 'dist/manifest.json'].some((file) => existsSync(join(absolute, entry.name, file))),
          )
          .map((entry) => join(absolute, entry.name))
      : [];
  });
  if (directories.length === 0) {
    throw new Error('No rule system plugins found.');
  }
  return directories.map(readBuiltPlugin);
}
