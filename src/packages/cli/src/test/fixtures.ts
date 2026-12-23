import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { onTestFinished } from 'vitest';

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

export function copyOfMausritter(): string {
  const root = temporaryFolder();
  mkdirSync(join(root, 'node_modules/@lorewyrm'), { recursive: true });
  symlinkSync(pluginApi, join(root, 'node_modules/@lorewyrm/plugin-api'), 'junction');

  const folder = join(root, 'my-plugin');
  for (const part of ['manifest.json', 'pack.json', 'golden.json', 'src']) {
    cpSync(join(pluginApi, 'fixtures/plugins/mausritter', part), join(folder, part), { recursive: true });
  }
  return folder;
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
