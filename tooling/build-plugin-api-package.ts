import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { build } from 'esbuild';

import { emptyTarget } from './empty-target.ts';
import { rawTextPlugin } from './raw-text-plugin.ts';

const repositoryRoot = resolve(import.meta.dirname, '..');
const packageRoot = join(repositoryRoot, 'src/packages/plugin-api');

const entryPoints = {
  index: 'src/index.ts',
  host: 'src/host/index.ts',
  theme: 'src/theme/index.ts',
  testing: 'src/testing/index.ts',
};

const copies: Record<string, string> = {
  'host/primitives.js': 'host/primitives.js',
  'host/shim-v1.js': 'host/shim-v1.js',
  'schema/v1/system-api.schema.json': 'schema/v1.json',
  'theme/theme-reference.json': 'theme/theme-reference.json',
  'README.md': 'README.md',
  LICENSE: 'LICENSE',
};

const publishedExports = {
  '.': { types: './types/index.d.ts', default: './lib/index.js' },
  './host': { types: './types/host/index.d.ts', default: './lib/host.js' },
  './theme': { types: './types/theme/index.d.ts', default: './lib/theme.js' },
  './testing': { types: './types/testing/index.d.ts', default: './lib/testing.js' },
  './host/shim-v1.js': './host/shim-v1.js',
  './host/primitives.js': './host/primitives.js',
  './schema/v1.json': './schema/v1.json',
  './theme/theme-reference.json': './theme/theme-reference.json',
};

type SourcePackageJson = Record<'name' | 'version' | 'description' | 'license' | 'repository' | 'type', unknown>;

export async function buildPluginApiPackage(target = join(packageRoot, 'dist')): Promise<void> {
  emptyTarget(target, packageRoot);

  execFileSync(
    process.execPath,
    [
      join(repositoryRoot, 'node_modules/typescript-7/bin/tsc'),
      '-p',
      join(packageRoot, 'tsconfig.build.json'),
      '--outDir',
      join(target, 'types'),
    ],
    { stdio: 'inherit' },
  );

  await build({
    absWorkingDir: packageRoot,
    entryPoints,
    outdir: join(target, 'lib'),
    bundle: true,
    splitting: true,
    format: 'esm',
    platform: 'neutral',
    target: 'es2022',
    charset: 'utf8',
    external: ['node:*'],
    plugins: [rawTextPlugin(packageRoot)],
    logLevel: 'warning',
  });

  for (const [source, destination] of Object.entries(copies)) {
    const file = join(target, destination);
    mkdirSync(dirname(file), { recursive: true });
    cpSync(join(packageRoot, source), file);
  }

  const { name, version, description, license, repository, type } = JSON.parse(
    readFileSync(join(packageRoot, 'package.json'), 'utf8'),
  ) as SourcePackageJson;
  const packageJson = { name, version, description, license, repository, type, exports: publishedExports };
  writeFileSync(join(target, 'package.json'), `${JSON.stringify(packageJson, null, 2)}\n`);

  const missing = Object.values(publishedExports)
    .flatMap((entry) => (typeof entry === 'string' ? [entry] : Object.values(entry)))
    .filter((file) => !existsSync(join(target, file)));
  if (missing.length > 0) {
    throw new Error(`The package misses ${missing.join(', ')}.`);
  }
}

if (process.argv[1] === import.meta.filename) {
  const target = process.argv[2];
  await buildPluginApiPackage(target ? resolve(target) : undefined);
  console.log('built @lorewyrm/plugin-api');
}
