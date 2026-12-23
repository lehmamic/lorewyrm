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

export function editJson<T>(file: string, change: (value: T) => void): void {
  const value = JSON.parse(readFileSync(file, 'utf8')) as T;
  change(value);
  writeFileSync(file, JSON.stringify(value));
}
