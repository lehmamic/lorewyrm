import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import type { PluginPack } from '@lorewyrm/plugin-api';

import { copyOfMausritter, editJson, mausritterPack } from '../test/fixtures.ts';
import { buildPlugin } from './build-plugin.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

function withCompendium(folder = 'mausritter-sample') {
  const plugin = copyOfMausritter();
  const pack = join(plugin, 'compendium', folder);
  cpSync(mausritterPack, pack, { recursive: true });
  return { plugin, pack };
}

describe('buildPlugin', () => {
  it('builds a plugin in a folder with another name', async () => {
    const plugin = copyOfMausritter();

    const { id } = await buildPlugin(plugin);

    expect(id).toBe('mausritter');
    expect(readdirSync(join(plugin, 'dist')).sort()).toEqual([
      'golden.json',
      'manifest.json',
      'pack.json',
      'system.js',
    ]);
    expect(readFileSync(join(plugin, 'dist/system.js'), 'utf8')).toContain('definePlugin(__plugin.default);');
  });

  it('takes a short text of an option and short texts on paper, but none longer than 300 characters', async () => {
    const plugin = copyOfMausritter();
    const file = join(plugin, 'pack.json');
    const option = (length: number) =>
      editJson<PluginPack>(file, (pack) => {
        const summary = { en: 'x'.repeat(length) };
        pack.entries[0]!.choices = [{ id: 'mood', type: 'pick', count: 1, options: [{ id: 'calm', summary }] }];
        pack.sheet = {
          ...pack.sheet!,
          print: {
            pages: [
              {
                width: 600,
                height: 800,
                blocks: [
                  {
                    id: 'gear',
                    x: 0,
                    y: 0,
                    width: 600,
                    height: 100,
                    parts: [{ kind: 'entries', bind: 'entries:item', summaries: true }],
                  },
                ],
              },
            ],
          },
        };
      });

    option(300);
    await expect(buildPlugin(plugin)).resolves.toMatchObject({ id: 'mausritter' });

    option(301);
    await expect(buildPlugin(plugin)).rejects.toThrow('/choices/0/options/0/summary/en');
  });

  it('writes the same bytes from every current folder', async () => {
    const plugin = copyOfMausritter();
    const bundle = async (currentFolder: string) => {
      vi.spyOn(process, 'cwd').mockReturnValue(currentFolder);
      await buildPlugin(plugin);
      return readFileSync(join(plugin, 'dist/system.js'), 'utf8');
    };

    const fromPlugin = await bundle(plugin);

    expect(await bundle(dirname(plugin))).toBe(fromPlugin);
    expect(fromPlugin).toContain('// src/system.ts');
  });

  it('names the sources from the root of the repository', async () => {
    const plugin = copyOfMausritter();
    mkdirSync(join(dirname(plugin), '.git'));

    await buildPlugin(plugin);

    expect(readFileSync(join(plugin, 'dist/system.js'), 'utf8')).toContain('// my-plugin/src/system.ts');
  });

  it('adds compendium packs and removes what is gone', async () => {
    const { plugin, pack } = withCompendium();
    mkdirSync(join(pack, 'images'));
    writeFileSync(join(pack, 'images/map.png'), 'image');
    writeFileSync(join(pack, 'notes.txt'), 'not part of the package');

    await buildPlugin(plugin);

    const built = join(plugin, 'dist/compendium/mausritter-sample');
    expect(readdirSync(built).sort()).toEqual(['images', 'pack.json']);
    expect(readFileSync(join(built, 'images/map.png'), 'utf8')).toBe('image');

    rmSync(join(plugin, 'compendium'), { recursive: true });
    rmSync(join(plugin, 'golden.json'));
    await buildPlugin(plugin);

    expect(readdirSync(join(plugin, 'dist')).sort()).toEqual(['manifest.json', 'pack.json', 'system.js']);
  });

  it('gives only the built files the version of a prerelease', async () => {
    const { plugin, pack } = withCompendium();
    const read = (file: string) => readFileSync(file, 'utf8');
    const versionOf = (file: string) => {
      const { version, manifest } = JSON.parse(read(file)) as { version?: string; manifest?: { version: string } };
      return version ?? manifest!.version;
    };
    const sources = [join(plugin, 'manifest.json'), join(pack, 'pack.json')];
    writeFileSync(join(plugin, 'package.json'), JSON.stringify({ version: versionOf(sources[0]!) }));
    const before = sources.map(read);

    const { version } = await buildPlugin(plugin, { prerelease: 'dev.1' });

    expect(version).toBe(`${versionOf(sources[0]!)}-dev.1`);
    expect(versionOf(join(plugin, 'dist/manifest.json'))).toBe(version);
    expect(versionOf(join(plugin, 'dist/compendium/mausritter-sample/pack.json'))).toBe(
      `${versionOf(sources[1]!)}-dev.1`,
    );
    expect(sources.map(read)).toEqual(before);
  });

  it('refuses compendium packs that the server would refuse', async () => {
    await expect(buildPlugin(withCompendium('other').plugin)).rejects.toThrow('must be named like the id of the pack');

    const book = withCompendium();
    editJson<{ manifest: { sources: { kind: string }[] } }>(join(book.pack, 'pack.json'), ({ manifest }) => {
      manifest.sources[0]!.kind = 'book';
    });
    await expect(buildPlugin(book.plugin)).rejects.toThrow('a plugin contains no books (mausritter-sample-srd)');

    const invalid = withCompendium();
    writeFileSync(join(invalid.pack, 'pack.json'), '{}');
    await expect(buildPlugin(invalid.plugin)).rejects.toThrow('is invalid');
    expect(existsSync(join(invalid.plugin, 'dist'))).toBe(false);
  });

  it('refuses a replaced id that two entries of the package claim', async () => {
    const { plugin, pack } = withCompendium();
    type Pack = { entries: { id: string; replaces?: string[] }[] };
    const former = (id: string) => `${id}-former`;
    let claimed = '';
    editJson<Pack>(join(pack, 'pack.json'), ({ entries }) => {
      claimed = former(entries[0]!.id);
      entries[0]!.replaces = [claimed];
    });
    editJson<Pack>(join(plugin, 'pack.json'), ({ entries }) => {
      entries[0]!.replaces = [claimed];
    });

    await expect(buildPlugin(plugin)).rejects.toThrow(`${claimed} is replaced by more than one entry`);
    expect(existsSync(join(plugin, 'dist'))).toBe(false);
  });

  it('compares the version of the package only when it has one', async () => {
    const plugin = copyOfMausritter();
    const packageJson = join(plugin, 'package.json');

    writeFileSync(packageJson, '{ "name": "anything" }');
    await expect(buildPlugin(plugin)).resolves.toMatchObject({ id: 'mausritter' });

    writeFileSync(packageJson, '{ "version": "9.9.9" }');
    await expect(buildPlugin(plugin)).rejects.toThrow('package version 9.9.9 differs from plugin version');
  });

  it('explains a missing or broken manifest', async () => {
    const plugin = copyOfMausritter();
    const manifest = join(plugin, 'manifest.json');

    editJson<{ version: string }>(manifest, (value) => (value.version = '1.0'));
    await expect(buildPlugin(plugin)).rejects.toThrow('does not match the schema PluginManifest');

    writeFileSync(manifest, '{');
    await expect(buildPlugin(plugin)).rejects.toThrow('manifest.json is no valid JSON');

    rmSync(manifest);
    await expect(buildPlugin(plugin)).rejects.toThrow('manifest.json does not exist');
  });

  it('refuses foreign and duplicate entry ids', async () => {
    const plugin = copyOfMausritter();
    const pack = join(plugin, 'pack.json');
    type Pack = { entries: { id: string }[] };

    editJson<Pack>(pack, ({ entries }) => entries.push({ ...entries[0]! }));
    await expect(buildPlugin(plugin)).rejects.toThrow('duplicate entry ids');

    editJson<Pack>(pack, ({ entries }) => (entries.at(-1)!.id = 'other:item:thing'));
    await expect(buildPlugin(plugin)).rejects.toThrow('entry ids must start with mausritter:');
  });

  it('refuses a bundle that loads modules', async () => {
    const plugin = copyOfMausritter();
    appendFileSync(join(plugin, 'src/system.ts'), '\nexport const load = (name: string) => import(name);\n');

    await expect(buildPlugin(plugin)).rejects.toThrow('must not load modules at runtime');
  });
});
