import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  type ContentPack,
  type ContentPackManifest,
  type Entry,
  type GoldenCase,
  packReferenceErrors,
  type PluginManifest,
  type PluginPack,
  startLevelErrors,
} from '@lorewyrm/plugin-api';

import { contentPackProblems } from '../pack/content-pack-problems.ts';
import { buildPlugin, bundlePlugin } from '../plugin/build-plugin.ts';
import { readPluginPack } from '../plugin/read-plugin-pack.ts';
import { displayPath, readJson } from '../read-json.ts';
import { type SchemaDefinition, schemaErrors } from '../schema-errors.ts';
import { extractArchive } from './extract-archive.ts';
import { type InspectedPackage, PackageKind, type PackagePart, textIn } from './inspected-package.ts';

type Problem = InspectedPackage['problems'][number];

const missingText = /: the (name|description|summary) has no \S+ text$/;

// Why: only the package that is inspected runs code of the plugin, never one it is compared with.
export type ReadOptions = { withCode?: boolean };

export async function readPackage(path: string, { withCode = false }: ReadOptions = {}): Promise<InspectedPackage> {
  if (!existsSync(path)) {
    throw new Error(`${displayPath(path)} does not exist.`);
  }
  if (statSync(path).isDirectory()) {
    return readDirectory(path, displayPath(path), withCode);
  }
  return inTemporaryFolder(async (folder) => {
    extractArchive(path, folder);
    return readDirectory(folder, displayPath(path), withCode);
  });
}

async function inTemporaryFolder<T>(action: (folder: string) => Promise<T>): Promise<T> {
  const folder = mkdtempSync(join(tmpdir(), 'lorewyrm-inspect-'));
  try {
    return await action(folder);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

async function readDirectory(directory: string, name: string, withCode: boolean): Promise<InspectedPackage> {
  const has = (file: string) => existsSync(join(directory, file));
  if (has('manifest.json') && has('src/system.ts')) {
    return readPluginSources(directory, name, withCode);
  }
  if (has('manifest.json') && has('system.js')) {
    return readBuiltPlugin(directory, name, withCode);
  }
  if (has('pack.json')) {
    const { part, manifest, problems } = readContentPack(directory, name);
    return {
      kind: PackageKind.ContentPack,
      id: part.id,
      system: manifest.system,
      version: part.version,
      name: textIn(manifest.name) || part.id,
      parts: [part],
      problems,
    };
  }
  throw new Error(`${name} is no rule plugin and no content pack.`);
}

async function readPluginSources(directory: string, name: string, withCode: boolean): Promise<InspectedPackage> {
  const inspected = readPluginData(directory, name, readPluginPack(directory));
  if (!withCode) {
    return inspected;
  }
  return inTemporaryFolder(async (output) => {
    try {
      await buildPlugin(directory, { output });
    } catch (error) {
      // Why: the build stops at its first problem, so an error in the code can hide behind one in the data.
      const messages = new Set([(error as Error).message, ...(await codeProblems(directory))]);
      const added = [...messages].filter((message) => !isCovered(message, inspected.problems));
      return { ...inspected, problems: [...inspected.problems, ...added.map((message) => ({ message }))] };
    }
    return withBundle(inspected, output);
  });
}

async function codeProblems(directory: string): Promise<string[]> {
  try {
    await bundlePlugin(directory);
    return [];
  } catch (error) {
    return [(error as Error).message];
  }
}

function isCovered(message: string, problems: Problem[]): boolean {
  const [first, ...rest] = message.split('\n').map((line) => line.trim());
  return (rest.length > 0 ? rest : [first!]).every((line) =>
    problems.some(
      (problem) =>
        line.includes(problem.message) ||
        problem.message.endsWith(line) ||
        (problem.entryId !== undefined && line.includes(problem.entryId)),
    ),
  );
}

function readBuiltPlugin(directory: string, name: string, withCode: boolean): InspectedPackage {
  const packFile = join(directory, 'pack.json');
  const pack = existsSync(packFile) ? readJson<PluginPack>(packFile) : { entries: [] };
  const inspected = readPluginData(directory, name, pack);
  return withCode ? withBundle(inspected, directory) : inspected;
}

function withBundle(inspected: InspectedPackage, directory: string): InspectedPackage {
  const { pack } = inspected.plugin!;
  const manifest = readJson<PluginManifest>(join(directory, 'manifest.json'));
  const script = readFileSync(join(directory, 'system.js'), 'utf8');
  return { ...inspected, plugin: { ...inspected.plugin!, bundle: { manifest, script, pack } } };
}

function readPluginData(directory: string, name: string, source: PluginPack): InspectedPackage {
  const manifest = readJson<PluginManifest>(join(directory, 'manifest.json'));
  requireReadable('PluginManifest', manifest, `${name}/manifest.json`);

  const { entries, problems } = readableEntries(source.entries, `${name}/pack.json`);
  const packErrors = schemaErrors('PluginPack', { ...source, entries: [] });
  // Why: the rest of a pack that does not match the schema cannot be shown, its entries can.
  const pack = packErrors.length > 0 ? { entries } : { ...source, entries };
  problems.push(
    ...[...packErrors, ...packReferenceErrors(pack), ...startLevelErrors(manifest, pack)].map((message) => ({
      message,
    })),
  );
  problems.push(...entryIdProblems(entries, manifest.id));

  const goldenFile = join(directory, 'golden.json');
  let golden = existsSync(goldenFile) ? readJson<GoldenCase[]>(goldenFile) : [];
  const goldenErrors = schemaErrors('GoldenCases', golden);
  if (goldenErrors.length > 0) {
    problems.push(...goldenErrors.map((error) => ({ message: `golden.json: ${error}` })));
    golden = [];
  }

  const compendium = join(directory, 'compendium');
  const packs = existsSync(compendium)
    ? readdirSync(compendium, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => readContentPack(join(compendium, entry.name), `${name}/compendium/${entry.name}`))
    : [];

  return {
    kind: PackageKind.Plugin,
    id: manifest.id,
    system: manifest.id,
    version: manifest.version,
    name: textIn(manifest.name),
    parts: [
      {
        kind: PackageKind.Plugin,
        id: manifest.id,
        version: manifest.version,
        originalLanguage: 'en',
        languages: manifest.languages,
        sources: [],
        entries,
        books: [],
      },
      ...packs.map((item) => item.part),
    ],
    problems: [...problems, ...packs.flatMap((item) => item.problems)],
    plugin: { pack, golden, compendium: packs.flatMap((item) => item.part.entries) },
  };
}

function readContentPack(
  directory: string,
  name: string,
): { part: PackagePart; manifest: ContentPackManifest; problems: Problem[] } {
  const pack = readJson<Partial<ContentPack> | null>(join(directory, 'pack.json'));
  if (!pack?.manifest) {
    throw new Error(`${name}/pack.json is no content pack, it has no manifest.`);
  }
  const { manifest } = pack;
  requireReadable('ContentPackManifest', manifest, `${name}/pack.json`);

  const { entries, problems } = readableEntries(pack.entries ?? [], `${name}/pack.json`);
  const invalid = new Set(problems.map((problem) => problem.entryId));
  const books = (pack.books ?? []).filter((book) => schemaErrors('BookContent', book).length === 0);
  const ids = new Set(entries.map((entry) => entry.id));
  for (const message of contentPackProblems(directory)) {
    const index = /^\/entries\/(\d+)/.exec(message)?.[1];
    if (index !== undefined || missingText.test(message)) {
      continue;
    }
    const entryId = /^(\S+): /.exec(message)?.[1];
    problems.push(
      entryId && ids.has(entryId) && !invalid.has(entryId)
        ? { entryId, message: message.slice(entryId.length + 2) }
        : { message },
    );
  }

  return {
    manifest,
    problems,
    part: {
      kind: PackageKind.ContentPack,
      id: manifest.id,
      version: manifest.version,
      originalLanguage: manifest.originalLanguage,
      languages: manifest.languages,
      sources: manifest.sources,
      entries,
      books,
      values: manifest.values,
    },
  };
}

function requireReadable(definition: SchemaDefinition, data: unknown, file: string): void {
  const errors = schemaErrors(definition, data);
  if (errors.length > 0) {
    throw new Error(
      `${file} does not match the schema ${definition}:\n${errors.map((item) => `- ${item}`).join('\n')}`,
    );
  }
}

function readableEntries(candidates: unknown, file: string): { entries: Entry[]; problems: Problem[] } {
  if (!Array.isArray(candidates)) {
    throw new Error(`${file} has no list of entries.`);
  }
  const entries: Entry[] = [];
  const problems: Problem[] = [];
  candidates.forEach((candidate: unknown, index) => {
    const errors = schemaErrors('Entry', candidate);
    if (errors.length === 0) {
      entries.push(candidate as Entry);
      return;
    }
    const { id, type, name } = (candidate ?? {}) as Partial<Entry>;
    const isListed =
      typeof id === 'string' && typeof type === 'string' && schemaErrors('LocalizedText', name).length === 0;
    if (isListed) {
      entries.push({ id, type, name: name! });
    }
    const messages = [...new Set(errors)].slice(0, 5);
    problems.push(
      ...messages.map((message) => (isListed ? { entryId: id, message } : { message: `/entries/${index}${message}` })),
    );
  });
  return { entries, problems };
}

function entryIdProblems(entries: Entry[], system: string): Problem[] {
  const seen = new Set<string>();
  return entries.flatMap(({ id }) => {
    const isDuplicate = seen.has(id);
    seen.add(id);
    return [
      ...(id.startsWith(`${system}:`) ? [] : [{ entryId: id, message: `the id must start with ${system}:` }]),
      ...(isDuplicate ? [{ entryId: id, message: 'duplicate id' }] : []),
    ];
  });
}
