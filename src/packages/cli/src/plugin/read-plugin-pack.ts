import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import type { Entry, PluginManifest, PluginPack } from '@lorewyrm/plugin-api';

import { readJson } from '../read-json.ts';

const srdFolder = 'srd';
export const srdLists = ['names.json', 'untranslated.json'];

export function readPluginPack(directory: string): PluginPack {
  const packPath = join(directory, 'pack.json');
  const pack = existsSync(packPath) ? readJson<PluginPack>(packPath) : { entries: [] };
  const srd = join(directory, srdFolder);
  if (!existsSync(srd)) {
    return pack;
  }
  const generated = readdirSync(srd)
    .filter((file) => file.endsWith('.json') && !srdLists.includes(file))
    .sort()
    .flatMap((file) => readJson<Entry[]>(join(srd, file)));
  return { ...pack, entries: [...pack.entries, ...generated] };
}

// Why: a source folder and a built folder both hold manifest.json and pack.json.
export function readNamedPlugin(directory: string): { manifest: PluginManifest; pack: PluginPack } {
  return { manifest: readJson<PluginManifest>(join(directory, 'manifest.json')), pack: readPluginPack(directory) };
}
