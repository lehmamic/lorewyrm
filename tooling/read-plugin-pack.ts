import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Entry, PluginPack } from '../src/packages/system-api/src/v1/schema-types.ts';

export const srdFolder = 'srd';
export const srdLists = ['names.json', 'untranslated.json'];

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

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
