import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, symlinkSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { buildCliPackage } from './build-cli-package.ts';
import { buildPluginApiPackage } from './build-plugin-api-package.ts';

const sources = resolve(import.meta.dirname, '../src/packages/cli');

export type CliConsumer = { folder: string; cli: string };

export async function installCliPackage(): Promise<CliConsumer> {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'cli-consumer-')));
  const cli = join(folder, 'node_modules/@lorewyrm/cli');
  const pluginApi = join(folder, 'node_modules/@lorewyrm/plugin-api');
  mkdirSync(pluginApi, { recursive: true });
  mkdirSync(cli, { recursive: true });
  await buildPluginApiPackage(pluginApi);
  await buildCliPackage(cli);

  const installedFolders = createRequire(join(sources, 'package.json')).resolve.paths('ajv')!;
  const { dependencies } = JSON.parse(readFileSync(join(sources, 'package.json'), 'utf8')) as {
    dependencies: Record<string, string>;
  };
  for (const dependency of Object.keys(dependencies)) {
    const link = join(folder, 'node_modules', dependency);
    if (!existsSync(link)) {
      const installed = installedFolders.map((root) => join(root, dependency)).find((path) => existsSync(path))!;
      mkdirSync(dirname(link), { recursive: true });
      symlinkSync(installed, link, 'junction');
    }
  }
  return { folder, cli };
}
