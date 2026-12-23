import './raw-text-hook.ts';

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';

const repositoryRoot = resolve(import.meta.dirname, '..');
const pluginRoots = ['src/systems', 'src/packages/plugin-api/fixtures/plugins'];

export function repositoryRuleProblems(directory: string): string[] {
  const name = relative(repositoryRoot, directory);
  const { id } = JSON.parse(readFileSync(join(directory, 'manifest.json'), 'utf8')) as { id: string };
  const packagePath = join(directory, 'package.json');
  const packageName = existsSync(packagePath)
    ? (JSON.parse(readFileSync(packagePath, 'utf8')) as { name: string }).name
    : null;
  return [
    ...(id === basename(directory) ? [] : [`${name}: the folder must be named after the plugin id ${id}.`]),
    ...(packageName === null || packageName === `@lorewyrm/system-${id}`
      ? []
      : [`${name}: the package must be named @lorewyrm/system-${id}.`]),
  ];
}

function pluginDirectories(): string[] {
  return pluginRoots.flatMap((root) =>
    readdirSync(join(repositoryRoot, root), { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && existsSync(join(repositoryRoot, root, entry.name, 'manifest.json')))
      .map((entry) => join(repositoryRoot, root, entry.name)),
  );
}

if (process.argv[1] === import.meta.filename) {
  // Why: this module needs the hook for ?raw imports, and static imports load before the hook is registered.
  const { buildPlugin } = await import('../src/packages/cli/src/plugin/build-plugin.ts');
  const requested = process.argv.slice(2).map((path) => resolve(path));
  const directories = requested.length > 0 ? requested : pluginDirectories();
  try {
    const problems = directories.flatMap(repositoryRuleProblems);
    if (problems.length > 0) {
      throw new Error(problems.join('\n'));
    }
    for (const directory of directories) {
      await buildPlugin(directory);
    }
    console.log(`built ${directories.length} rule system plugin(s)`);
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}
