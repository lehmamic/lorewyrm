import { randomUUID } from 'node:crypto';
import { cpSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { buildPlugin } from '../plugin/build-plugin.ts';
import {
  contentPack,
  copyOfMausritter,
  editJson,
  entry,
  mausritterPack,
  temporaryFolder,
  writePack,
  zipOf,
} from '../test/fixtures.ts';
import { entriesOf } from './inspected-package.ts';
import { readPackage } from './read-package.ts';

describe('readPackage', () => {
  it('reads a content pack as folder and as zip', async () => {
    const folder = await readPackage(contentPack);
    const zip = await readPackage(zipOf(contentPack));

    expect(folder).toMatchObject({ kind: 'contentPack', id: 'dnd-2024-sample', system: 'dnd-2024', problems: [] });
    expect(folder.parts[0]!.books.length).toBeGreaterThan(0);
    expect(zip).toEqual(folder);
  });

  it('reads the sources, the build and the zip of a plugin with its packs', async () => {
    const plugin = copyOfMausritter();
    cpSync(mausritterPack, join(plugin, 'compendium/mausritter-sample'), { recursive: true });
    const sources = await readPackage(plugin, { withCode: true });
    expect(existsSync(join(plugin, 'dist'))).toBe(false);
    await buildPlugin(plugin);

    const built = await readPackage(join(plugin, 'dist'), { withCode: true });
    const zip = await readPackage(zipOf(join(plugin, 'dist')), { withCode: true });

    expect(sources).toMatchObject({ kind: 'plugin', id: 'mausritter', problems: [] });
    expect(sources.parts.map((part) => part.id)).toEqual(['mausritter', 'mausritter-sample']);
    expect(sources.plugin?.bundle?.script).toContain('definePlugin');
    expect(built).toEqual(sources);
    expect(zip).toEqual(sources);
  });

  it('does not build a plugin that is only compared with', async () => {
    expect((await readPackage(copyOfMausritter())).plugin?.bundle).toBeUndefined();
  });

  it('shows a plugin that cannot be built', async () => {
    const plugin = copyOfMausritter();
    writeFileSync(join(plugin, 'src/system.ts'), 'const broken = ;');

    const inspected = await readPackage(plugin, { withCode: true });

    expect(inspected.plugin?.bundle).toBeUndefined();
    expect(inspected.problems.map((problem) => problem.message).join()).toContain('system.ts');
    expect(entriesOf(inspected).length).toBeGreaterThan(0);
  });

  it('names an error in the code next to a problem of the data', async () => {
    const plugin = copyOfMausritter();
    editJson<{ entries: unknown[] }>(join(plugin, 'pack.json'), ({ entries }) => {
      entries.push(entries[0]);
    });
    const messages = async () => (await readPackage(plugin, { withCode: true })).problems.map(({ message }) => message);

    expect(await messages()).toEqual(['duplicate id']);
    writeFileSync(join(plugin, 'src/system.ts'), 'const broken = ;');
    expect(await messages()).toEqual(['duplicate id', expect.stringContaining('system.ts')]);
  });

  it('keeps an entry that does not match the schema and names its problem', async () => {
    const pack = writePack([entry('test:spell:light'), { ...entry('test:spell:dark'), tags: 'none' as never }]);

    const inspected = await readPackage(pack);

    expect(entriesOf(inspected).map(({ id }) => id)).toEqual(['test:spell:light', 'test:spell:dark']);
    expect(entriesOf(inspected)[1]).not.toHaveProperty('tags');
    expect(inspected.problems).toEqual([{ entryId: 'test:spell:dark', message: '/tags must be array' }]);
  });

  it('finds the problems of the import rules', async () => {
    const pack = writePack([entry('test:spell:light', { sources: [{ source: 'other' }] })]);

    expect((await readPackage(pack)).problems).toEqual([
      { entryId: 'test:spell:light', message: 'the source other is not declared in the manifest' },
    ]);
  });

  it('writes nothing outside its folder for a zip with other paths', async () => {
    const names = [randomUUID(), randomUUID()];
    const zip = zipOf(contentPack, { [`../${names[0]}`]: 'x', [`images/../../${names[1]}`]: 'x' });

    expect((await readPackage(zip)).id).toBe('dnd-2024-sample');
    expect(names.filter((name) => existsSync(join(tmpdir(), name)))).toEqual([]);
  });

  it('refuses what is no package', async () => {
    const folder = temporaryFolder();
    const broken = join(folder, 'broken.zip');
    writeFileSync(broken, 'no zip');

    await expect(readPackage(folder)).rejects.toThrow('is no rule plugin and no content pack');
    await expect(readPackage(broken)).rejects.toThrow('is no readable zip');
    await expect(readPackage(join(folder, 'missing'))).rejects.toThrow('does not exist');
    const pack = writePack([]);
    editJson<{ manifest: { version: string } }>(join(pack, 'pack.json'), ({ manifest }) => {
      manifest.version = '1';
    });
    await expect(readPackage(pack)).rejects.toThrow('does not match the schema ContentPackManifest');
  });
});
