import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';

import { type Zippable, zipSync } from 'fflate';
import { onTestFinished } from 'vitest';

import type { ContentPack, ContentPackManifest, Entry, PluginPack } from '@lorewyrm/plugin-api';

const pluginApi = resolve(import.meta.dirname, '../../../plugin-api');

export const contentPack = join(pluginApi, 'fixtures/content-packs/dnd-2024-sample');
export const mausritterPack = join(pluginApi, 'fixtures/content-packs/mausritter-sample');

const finishedMouse = {
  systemId: 'mausritter',
  values: { str: 9, dex: 11, wil: 8, hp: 3, pips: 4 },
  choices: {
    'mausritter:body:mouse#attributes': { rolls: [9, 11, 8] },
    'mausritter:body:mouse#background': { rolls: [1, 2], options: ['kitchen-forager'] },
    'mausritter:body:mouse#hit-protection': { rolls: [3] },
    'mausritter:body:mouse#pips': { rolls: [4] },
  },
  entries: [{ id: 'mausritter:body:mouse' }],
};

export function temporaryFolder(): string {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'lorewyrm-cli-')));
  onTestFinished(() => rmSync(folder, { recursive: true, force: true }));
  return folder;
}

export const copyOfMausritter = () => copyOfPlugin('mausritter', ['manifest.json', 'pack.json', 'golden.json', 'src']);

export const copyOfMigrating = () =>
  copyOfPlugin('migrating', ['manifest.json', 'pack.json', 'golden.json', 'src', 'migrations']);

function copyOfPlugin(name: string, parts: readonly string[]): string {
  const root = temporaryFolder();
  mkdirSync(join(root, 'node_modules/@lorewyrm'), { recursive: true });
  symlinkSync(pluginApi, join(root, 'node_modules/@lorewyrm/plugin-api'), 'junction');

  const folder = join(root, 'my-plugin');
  for (const part of parts) {
    cpSync(join(pluginApi, 'fixtures/plugins', name, part), join(folder, part), { recursive: true });
  }
  return folder;
}

export function copyOfMausritterThatNeedsADescription(): string {
  const plugin = copyOfMausritter();
  cpSync(mausritterPack, join(plugin, 'compendium/mausritter-sample'), { recursive: true });
  const spear = 'mausritter:item:twig-spear';
  const { description } = (
    JSON.parse(readFileSync(join(mausritterPack, 'pack.json'), 'utf8')) as ContentPack
  ).entries.find(({ id }) => id === spear)!;
  editJson<PluginPack>(join(plugin, 'pack.json'), ({ entries }) => {
    entries.push({ id: spear, type: 'item', name: { en: 'Pack spear' }, description: { en: 'Pack text.' } });
  });
  const source = join(plugin, 'src/system.ts');
  const check = `if (host.entries.get<Entry>('${spear}')?.description?.['en'] !== ${JSON.stringify(description?.['en'])}) {
    throw new Error('No description of the compendium');
  }`;
  writeFileSync(
    source,
    readFileSync(source, 'utf8')
      .replace('deriveStats(character, host) {', `deriveStats(character, host) {\n${check}`)
      .replace('definePlugin({', `definePlugin({\nmigrate: (character, _, host) => {\n${check}\nreturn character;\n},`),
  );
  return plugin;
}

export const daggerheart = join(pluginApi, 'fixtures/plugins/daggerheart');

type PackOptions = { manifest?: Partial<ContentPackManifest>; books?: ContentPack['books'] };

export function entry(id: string, changes: Partial<Entry> = {}): Entry {
  const [, type, slug] = id.split(':') as [string, string, string];
  return {
    id,
    type,
    name: { en: slug, de: `${slug} (de)` },
    description: { en: 'Text.', de: 'Text.' },
    summary: { en: 'Short.', de: 'Kurz.' },
    sources: [{ source: 'free' }],
    ...changes,
  };
}

export function writePack(entries: Entry[], { manifest, books }: PackOptions = {}): string {
  const folder = temporaryFolder();
  const pack: ContentPack = {
    manifest: {
      id: 'invented',
      system: 'test',
      version: '1.0.0',
      schemaVersion: 1,
      originalLanguage: 'en',
      languages: ['en', 'de'],
      sources: [
        { id: 'free', kind: 'srd', name: { en: 'Free rules' }, license: 'CC-BY-4.0', attribution: 'Invented.' },
      ],
      ...manifest,
    },
    entries,
    ...(books ? { books } : {}),
  };
  writeFileSync(join(folder, 'pack.json'), JSON.stringify(pack));
  return folder;
}

export function zipOf(folder: string, extra: Record<string, string> = {}): string {
  const files: Zippable = Object.fromEntries(
    Object.entries(extra).map(([name, text]) => [name, new TextEncoder().encode(text)]),
  );
  for (const item of readdirSync(folder, { recursive: true, withFileTypes: true }).filter((file) => file.isFile())) {
    const file = join(item.parentPath, item.name);
    files[relative(folder, file).replaceAll('\\', '/')] = readFileSync(file);
  }
  const archive = join(temporaryFolder(), 'package.zip');
  writeFileSync(archive, zipSync(files));
  return archive;
}

export function writeSnapshot(plugin: string, version: string, name: string, changes: object = {}): string {
  const folder = join(plugin, 'migrations/fixtures', version);
  mkdirSync(folder, { recursive: true });
  const file = join(folder, `${name}.json`);
  writeFileSync(file, JSON.stringify({ ...finishedMouse, ...changes }));
  return file;
}

export function editJson<T>(file: string, change: (value: T) => void): void {
  const value = JSON.parse(readFileSync(file, 'utf8')) as T;
  change(value);
  writeFileSync(file, JSON.stringify(value));
}
