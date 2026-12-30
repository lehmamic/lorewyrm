import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  completeEntries,
  type ContentPack,
  type Entry,
  type GoldenCase,
  type PluginBundle,
  type PluginManifest,
  type PluginPack,
} from '@lorewyrm/plugin-api';
import type { LoadedPackage, PreviewEntries } from '@lorewyrm/plugin-preview/protocol';

import { PackageKind } from '../inspect/inspected-package.ts';
import { readPackage } from '../inspect/read-package.ts';
import { buildPlugin } from '../plugin/build-plugin.ts';
import { displayPath, readJson } from '../read-json.ts';
import { characterOfFile, exampleCharacters } from './read-characters.ts';

export type PackageSources = { directory: string; character?: string; additions: readonly string[] };

export async function readAdditions(
  paths: readonly string[],
  system: string | undefined,
  srd: readonly Entry[] = [],
  warn: (message: string) => void = console.error,
): Promise<PreviewEntries[]> {
  const additions: PreviewEntries[] = [];
  for (const path of paths) {
    const inspected = await readPackage(path);
    if (inspected.kind !== PackageKind.ContentPack) {
      throw new Error(`${displayPath(path)} is no content pack.`);
    }
    if (system !== undefined && inspected.system !== system) {
      throw new Error(`${displayPath(path)}: the pack belongs to ${inspected.system}, the plugin is ${system}.`);
    }
    if (inspected.problems.length > 0) {
      warn(`${displayPath(path)} has ${inspected.problems.length} problems, lorewyrm inspect shows what is wrong.`);
    }
    additions.push(
      ...inspected.parts.map((part) => ({
        originalLanguage: part.originalLanguage,
        entries: completeEntries(part, srd),
        values: part.values,
      })),
    );
  }
  return additions;
}

export async function loadPackage(
  { directory, character, additions }: PackageSources,
  { output, revision }: { output: string; revision: number },
): Promise<LoadedPackage> {
  await buildPlugin(directory, { output });
  const bundle: PluginBundle = {
    manifest: readJson<PluginManifest>(join(output, 'manifest.json')),
    script: readFileSync(join(output, 'system.js'), 'utf8'),
    pack: readJson<PluginPack>(join(output, 'pack.json')),
  };
  const { id: system, version } = bundle.manifest;
  const built = builtCompendium(output);
  const srd = built.flatMap((part) => part.entries);
  const compendium = [...built, ...(await readAdditions(additions, system, srd))];
  const entries = [...bundle.pack.entries, ...compendium.flatMap((part) => part.entries)];
  const goldenFile = join(output, 'golden.json');
  const golden = existsSync(goldenFile) ? readJson<GoldenCase[]>(goldenFile) : [];
  const characters = character
    ? [characterOfFile(character, system, entries)]
    : exampleCharacters({ directory, golden, system, version, entries });
  return { revision, bundle, compendium, characters };
}

function builtCompendium(output: string): PreviewEntries[] {
  const root = join(output, 'compendium');
  if (!existsSync(root)) {
    return [];
  }
  return readdirSync(root)
    .sort()
    .map((name) => {
      const { manifest, entries } = readJson<ContentPack>(join(root, name, 'pack.json'));
      return { originalLanguage: manifest.originalLanguage, entries, values: manifest.values };
    });
}
