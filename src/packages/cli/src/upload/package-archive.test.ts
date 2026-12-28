import { cpSync, readFileSync, truncateSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import { buildPlugin } from '../plugin/build-plugin.ts';
import { contentPack, copyOfMausritter, mausritterPack, temporaryFolder } from '../test/fixtures.ts';
import { maxArchiveBytes, packageArchive } from './package-archive.ts';

const filesOf = async (path: string) => Object.keys(unzipSync(await packageArchive(path))).sort();
const plugin = ['golden.json', 'manifest.json', 'pack.json', 'system.js'];

describe('packageArchive', () => {
  it('contains pack.json and the images of a content pack, nothing else', async () => {
    const folder = temporaryFolder();
    cpSync(contentPack, folder, { recursive: true });
    writeFileSync(join(folder, 'notes.txt'), 'private');
    writeFileSync(join(folder, 'golden.json'), '[]');

    const files = unzipSync(await packageArchive(folder));

    expect(Object.keys(files).sort()).toEqual(['images/cave-toad.png', 'images/sample-handbook.png', 'pack.json']);
    expect(Buffer.from(files['pack.json']!)).toEqual(readFileSync(join(contentPack, 'pack.json')));
    expect(Buffer.from(files['images/cave-toad.png']!)).toEqual(
      readFileSync(join(contentPack, 'images/cave-toad.png')),
    );
  });

  it('builds the sources of a plugin and packs its compendium', async () => {
    const folder = copyOfMausritter();
    cpSync(mausritterPack, join(folder, 'compendium/mausritter-sample'), { recursive: true });

    expect(await filesOf(folder)).toEqual(['compendium/mausritter-sample/pack.json', ...plugin]);
  });

  it('packs a built plugin as it is', async () => {
    const folder = copyOfMausritter();
    await buildPlugin(folder);
    writeFileSync(join(folder, 'dist/notes.txt'), 'private');

    expect(await filesOf(join(folder, 'dist'))).toEqual(plugin);
  });

  it('sends a zip as it is', async () => {
    const file = join(temporaryFolder(), 'package.zip');
    writeFileSync(file, 'the server checks this');

    expect(Buffer.from(await packageArchive(file)).toString()).toBe('the server checks this');
  });

  it('refuses a file that is too large', async () => {
    const file = join(temporaryFolder(), 'package.zip');
    writeFileSync(file, '');
    truncateSync(file, maxArchiveBytes + 1024 * 1024);

    await expect(packageArchive(file)).rejects.toThrow('The archive has 91.0 MB, the server accepts 90.0 MB.');
  });

  it('explains what a package is', async () => {
    const folder = temporaryFolder();

    await expect(packageArchive(folder)).rejects.toThrow('is no package. Accepted are:');
    writeFileSync(join(folder, 'pack.json'), '{ "entries": [] }');
    await expect(packageArchive(folder)).rejects.toThrow('is no package');
    writeFileSync(join(folder, 'pack.json'), '{');
    await expect(packageArchive(folder)).rejects.toThrow('no valid JSON');
    await expect(packageArchive(join(folder, 'missing'))).rejects.toThrow('does not exist');
  });
});
