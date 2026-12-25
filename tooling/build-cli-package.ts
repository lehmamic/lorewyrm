import { chmodSync, cpSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { build } from 'esbuild';

import { buildPreviewPage } from './build-preview-page.ts';
import { emptyTarget } from './empty-target.ts';
import { rawTextPlugin } from './raw-text-plugin.ts';

const packageRoot = resolve(import.meta.dirname, '../src/packages/cli');

type SourcePackageJson = Record<
  'name' | 'version' | 'description' | 'license' | 'repository' | 'type' | 'engines',
  unknown
> & { dependencies: Record<string, string> };

export async function buildCliPackage(target = join(packageRoot, 'dist')): Promise<void> {
  emptyTarget(target, packageRoot);

  const { name, version, description, license, repository, type, engines, dependencies } = JSON.parse(
    readFileSync(join(packageRoot, 'package.json'), 'utf8'),
  ) as SourcePackageJson;

  const program = join(target, 'lib/main.js');
  const { metafile } = await build({
    absWorkingDir: packageRoot,
    entryPoints: ['src/main.ts'],
    outfile: program,
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node22',
    charset: 'utf8',
    banner: { js: '#!/usr/bin/env node' },
    external: Object.keys(dependencies).flatMap((dependency) => [dependency, `${dependency}/*`]),
    plugins: [rawTextPlugin(packageRoot)],
    logLevel: 'warning',
    metafile: true,
  });
  chmodSync(program, 0o755);
  const bundled = Object.keys(metafile.inputs).find((input) => input.includes('node_modules/'));
  if (bundled) {
    throw new Error(`lib/main.js would bundle ${bundled}. Name the package in the dependencies of the CLI.`);
  }

  await buildPreviewPage({ outDir: join(target, 'preview'), noticesFile: join(target, 'THIRD-PARTY-NOTICES.md') });

  for (const file of ['README.md', 'LICENSE']) {
    cpSync(join(packageRoot, file), join(target, file));
  }
  const packageJson = {
    name,
    version,
    description,
    license,
    repository,
    type,
    engines,
    bin: { lorewyrm: 'lib/main.js' },
    dependencies,
  };
  writeFileSync(join(target, 'package.json'), `${JSON.stringify(packageJson, null, 2)}\n`);
}

if (process.argv[1] === import.meta.filename) {
  const target = process.argv[2];
  await buildCliPackage(target ? resolve(target) : undefined);
  console.log('built @lorewyrm/cli');
}
