import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

import { build, type Plugin } from 'esbuild';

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

// Why: esbuild writes module paths into the output, so an absolute path would differ on every machine.
const rawText: Plugin = {
  name: 'raw-text',
  setup: ({ onResolve, onLoad }) => {
    onResolve({ filter: /\?raw$/ }, ({ path, resolveDir }) => ({
      path: relative(packageRoot, resolve(resolveDir, path.replace(/\?raw$/, ''))).replaceAll('\\', '/'),
      namespace: 'raw',
    }));
    onLoad({ filter: /.*/, namespace: 'raw' }, ({ path }) => ({
      contents: readFileSync(join(packageRoot, path), 'utf8'),
      loader: 'text',
    }));
  },
};

function emptyTarget(target: string): void {
  if (!relative(target, packageRoot).startsWith('..')) {
    throw new Error(`${target} contains the sources of the package.`);
  }
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
}

export async function buildPluginApiPackage(target = join(packageRoot, 'dist')): Promise<void> {
  emptyTarget(target);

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
    plugins: [rawText],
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
