import { cpSync, existsSync, mkdirSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { build } from 'esbuild';

import {
  type ContentPack,
  type Entry,
  packReferenceErrors,
  type PluginManifest,
  rollTableErrors,
  startLevelErrors,
} from '@lorewyrm/plugin-api';
import { hasDynamicImport } from '@lorewyrm/plugin-api/host';
import { themeContrastErrors } from '@lorewyrm/plugin-api/theme';

import { requireValidContentPack } from '../pack/content-pack-problems.ts';
import { type EntryPack, replacementProblems } from '../pack/replacement-problems.ts';
import { displayPath, readJson } from '../read-json.ts';
import { type SchemaDefinition, schemaErrors } from '../schema-errors.ts';
import { withPrerelease } from './dev-version.ts';
import { readPluginPack } from './read-plugin-pack.ts';

const compendiumFolder = 'compendium';

function requireValid(definition: SchemaDefinition, data: unknown, file: string) {
  const errors = schemaErrors(definition, data);
  if (errors.length > 0) {
    throw new Error(`${file} does not match the schema ${definition}:\n  ${errors.join('\n  ')}`);
  }
}

function compendiumNames(directory: string): string[] {
  const root = join(directory, compendiumFolder);
  if (!existsSync(root)) {
    return [];
  }
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

function compendiumPacks(directory: string, system: string): string[] {
  const names = compendiumNames(directory);
  for (const name of names) {
    const folder = join(directory, compendiumFolder, name);
    requireValidContentPack(folder);
    const { manifest } = readJson<ContentPack>(join(folder, 'pack.json'));
    if (manifest.id !== name) {
      throw new Error(`${displayPath(folder)}: the folder must be named like the id of the pack (${manifest.id}).`);
    }
    if (manifest.system !== system) {
      throw new Error(`${displayPath(folder)}: the pack belongs to ${manifest.system}, the plugin is ${system}.`);
    }
    const books = manifest.sources.filter((source) => source.kind !== 'srd').map((source) => source.id);
    if (books.length > 0) {
      throw new Error(`${displayPath(folder)}: a plugin contains no books (${books.join(', ')}).`);
    }
  }
  return names;
}

function compendiumEntries(directory: string, packs: readonly string[]): EntryPack[] {
  return packs.map((name) => ({
    name: `${compendiumFolder}/${name}`,
    entries: readJson<ContentPack>(join(directory, compendiumFolder, name, 'pack.json')).entries,
  }));
}

export function srdEntries(directory: string): Entry[] {
  return compendiumEntries(directory, compendiumNames(directory)).flatMap((pack) => pack.entries);
}

// Why: the app shows an entry of the compendium instead of the one of pack.json with the same id.
export function pluginEntries(directory: string): Entry[] {
  const all = [...readPluginPack(directory).entries, ...srdEntries(directory)];
  return [...new Map(all.map((entry) => [entry.id, entry])).values()];
}

function setPackPrerelease(file: string, prerelease: string): void {
  const pack = readJson<ContentPack>(file);
  const manifest = { ...pack.manifest, version: withPrerelease(pack.manifest.version, prerelease) };
  writeFileSync(file, `${JSON.stringify({ ...pack, manifest })}\n`);
}

// Why: esbuild writes paths relative to this folder into the bundle, so the bytes must not depend on the current folder.
function bundleRoot(directory: string): string {
  for (let folder = directory; ; folder = dirname(folder)) {
    if (existsSync(join(folder, '.git'))) {
      return folder;
    }
    if (folder === dirname(folder)) {
      return directory;
    }
  }
}

export async function bundlePlugin(directory: string): Promise<string> {
  const source = realpathSync(directory);
  const result = await build({
    absWorkingDir: bundleRoot(source),
    entryPoints: [join(source, 'src/system.ts')],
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
  if (hasDynamicImport(script) || /\brequire\s*\(/.test(script)) {
    throw new Error(`${displayPath(directory)}: a plugin bundle must not load modules at runtime.`);
  }
  return script;
}

export type BuildOptions = { prerelease?: string; output?: string };

export async function buildPlugin(
  directory: string,
  { prerelease, output = join(directory, 'dist') }: BuildOptions = {},
): Promise<PluginManifest> {
  const name = displayPath(directory);
  const manifest = readJson<PluginManifest>(join(directory, 'manifest.json'));
  requireValid('PluginManifest', manifest, `${name}/manifest.json`);

  const packagePath = join(directory, 'package.json');
  if (existsSync(packagePath)) {
    const { version } = readJson<{ version?: string }>(packagePath);
    if (version !== undefined && version !== manifest.version) {
      throw new Error(`${name}: package version ${version} differs from plugin version ${manifest.version}.`);
    }
  }

  const pack = readPluginPack(directory);
  requireValid('PluginPack', pack, `${name}/pack.json`);
  const { entries, theme } = pack;
  const problems = [
    ...packReferenceErrors(pack),
    ...startLevelErrors(manifest, pack),
    ...themeContrastErrors(theme ?? {}),
  ];
  if (problems.length > 0) {
    throw new Error(`${name}/pack.json:\n  ${problems.join('\n  ')}`);
  }
  const entryIds = entries.map((entry) => entry.id);
  const foreign = entryIds.filter((id) => !id.startsWith(`${manifest.id}:`));
  if (foreign.length > 0) {
    throw new Error(`${name}: entry ids must start with ${manifest.id}: (${foreign.join(', ')}).`);
  }
  const seen = new Set<string>();
  const duplicates = entryIds.filter((id) => seen.size === seen.add(id).size);
  if (duplicates.length > 0) {
    throw new Error(`${name}: duplicate entry ids (${duplicates.join(', ')}).`);
  }

  const goldenPath = join(directory, 'golden.json');
  const hasGoldenCases = existsSync(goldenPath);
  if (hasGoldenCases) {
    requireValid('GoldenCases', readJson(goldenPath), `${name}/golden.json`);
  }
  const packs = compendiumPacks(directory, manifest.id);
  const found = new Set(packReferenceErrors(pack));
  const acrossPacks = rollTableErrors(pluginEntries(directory)).filter((problem) => !found.has(problem));
  if (acrossPacks.length > 0) {
    throw new Error(`${name}:\n  ${acrossPacks.join('\n  ')}`);
  }
  const replacements = replacementProblems([{ name: 'pack.json', entries }, ...compendiumEntries(directory, packs)]);
  if (replacements.length > 0) {
    throw new Error(`${name}:\n  ${replacements.join('\n  ')}`);
  }

  const script = await bundlePlugin(directory);

  const builtManifest = prerelease ? { ...manifest, version: withPrerelease(manifest.version, prerelease) } : manifest;
  mkdirSync(output, { recursive: true });
  writeFileSync(join(output, 'manifest.json'), `${JSON.stringify(builtManifest, null, 2)}\n`);
  writeFileSync(join(output, 'system.js'), script);
  writeFileSync(join(output, 'pack.json'), `${JSON.stringify(pack)}\n`);

  rmSync(join(output, 'golden.json'), { force: true });
  if (hasGoldenCases) {
    cpSync(goldenPath, join(output, 'golden.json'));
  }
  rmSync(join(output, compendiumFolder), { recursive: true, force: true });
  for (const pack of packs) {
    for (const part of ['pack.json', 'images']) {
      const source = join(directory, compendiumFolder, pack, part);
      if (existsSync(source)) {
        cpSync(source, join(output, compendiumFolder, pack, part), { recursive: true });
      }
    }
    if (prerelease) {
      setPackPrerelease(join(output, compendiumFolder, pack, 'pack.json'), prerelease);
    }
  }
  return builtManifest;
}
