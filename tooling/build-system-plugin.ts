import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

import { build } from 'esbuild';

import { packReferenceErrors } from '../src/packages/system-api/src/pack-references.ts';
import { themeContrastErrors } from '../src/packages/system-api/src/theme/index.ts';
import type { PluginPack } from '../src/packages/system-api/src/v1/schema-types.ts';
import { type SchemaDefinition, schemaErrors } from './system-api-schema.ts';

const repositoryRoot = resolve(import.meta.dirname, '..');

export const pluginRoots = ['src/systems', 'src/packages/system-api/fixtures/plugins'];

export function systemPluginDirectories(): string[] {
  return pluginRoots.flatMap((root) => {
    const absolute = join(repositoryRoot, root);
    return existsSync(absolute)
      ? readdirSync(absolute, { withFileTypes: true })
          .filter((entry) => entry.isDirectory() && existsSync(join(absolute, entry.name, 'manifest.json')))
          .map((entry) => join(absolute, entry.name))
      : [];
  });
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function requireValid(definition: SchemaDefinition, data: unknown, file: string) {
  const errors = schemaErrors(definition, data);
  if (errors.length > 0) {
    throw new Error(`${file} does not match the schema ${definition}:\n  ${errors.join('\n  ')}`);
  }
}

export async function buildSystemPlugin(directory: string): Promise<void> {
  const name = relative(repositoryRoot, directory);
  const manifest = readJson(join(directory, 'manifest.json')) as { id: string; version: string };
  requireValid('PluginManifest', manifest, `${name}/manifest.json`);
  if (manifest.id !== directory.split(/[\\/]/).pop()) {
    throw new Error(`${name}: the folder must be named after the plugin id ${manifest.id}.`);
  }

  const packagePath = join(directory, 'package.json');
  if (existsSync(packagePath)) {
    const packageJson = readJson(packagePath) as { name: string; version: string };
    if (packageJson.name !== `@dm-tool/system-${manifest.id}`) {
      throw new Error(`${name}: the package must be named @dm-tool/system-${manifest.id}.`);
    }
    if (packageJson.version !== manifest.version) {
      throw new Error(
        `${name}: package version ${packageJson.version} differs from plugin version ${manifest.version}.`,
      );
    }
  }

  const packPath = join(directory, 'pack.json');
  const pack = existsSync(packPath) ? readJson(packPath) : { entries: [] };
  requireValid('PluginPack', pack, `${name}/pack.json`);
  const { entries, theme } = pack as PluginPack;
  const problems = [...packReferenceErrors(pack as PluginPack), ...themeContrastErrors(theme ?? {})];
  if (problems.length > 0) {
    throw new Error(`${name}/pack.json:\n  ${problems.join('\n  ')}`);
  }
  const entryIds = entries.map((entry) => entry.id);
  const foreign = entryIds.filter((id) => !id.startsWith(`${manifest.id}:`));
  if (foreign.length > 0) {
    throw new Error(`${name}: entry ids must start with ${manifest.id}: (${foreign.join(', ')}).`);
  }
  const duplicates = entryIds.filter((id, index) => entryIds.indexOf(id) !== index);
  if (duplicates.length > 0) {
    throw new Error(`${name}: duplicate entry ids (${duplicates.join(', ')}).`);
  }

  const goldenPath = join(directory, 'golden.json');
  if (existsSync(goldenPath)) {
    requireValid('GoldenCases', readJson(goldenPath), `${name}/golden.json`);
  }

  const result = await build({
    entryPoints: [join(directory, 'src/system.ts')],
    bundle: true,
    write: false,
    format: 'iife',
    globalName: '__plugin',
    platform: 'neutral',
    target: 'es2022',
    charset: 'utf8',
    legalComments: 'none',
    footer: { js: 'definePlugin(__plugin.default);' },
    logLevel: 'silent',
  });
  const script = result.outputFiles[0]!.text;
  if (/\bimport\s*\(|\brequire\s*\(/.test(script)) {
    throw new Error(`${name}: a plugin bundle must not load modules at runtime.`);
  }

  const dist = join(directory, 'dist');
  mkdirSync(dist, { recursive: true });
  writeFileSync(join(dist, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(join(dist, 'system.js'), script);
  writeFileSync(join(dist, 'pack.json'), `${JSON.stringify(pack)}\n`);
}

if (process.argv[1] === import.meta.filename) {
  const requested = process.argv.slice(2).map((path) => resolve(path));
  const directories = requested.length > 0 ? requested : systemPluginDirectories();
  for (const directory of directories) {
    await buildSystemPlugin(directory);
  }
  console.log(`built ${directories.length} rule system plugin(s)`);
}
