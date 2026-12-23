import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import type { CharacterDraft, PluginManifest } from '@lorewyrm/plugin-api';

import { copyOfMausritter, editJson, writeSnapshot } from '../test/fixtures.ts';
import { releasePlugin } from './release-plugin.ts';

const version = '0.5.0';

function pluginAt(newVersion = version): string {
  const plugin = copyOfMausritter();
  editJson<PluginManifest>(join(plugin, 'manifest.json'), (manifest) => {
    manifest.version = newVersion;
  });
  return plugin;
}

const snapshotsOf = (plugin: string) => join(plugin, 'migrations/fixtures', version);
const readSnapshot = (plugin: string, name: string) =>
  JSON.parse(readFileSync(join(snapshotsOf(plugin), `${name}.json`), 'utf8')) as CharacterDraft;

describe('releasePlugin', () => {
  it('carries the snapshots of the last release over through the hook migrate', async () => {
    const plugin = pluginAt();
    const source = join(plugin, 'src/system.ts');
    const hook = 'migrate: (character, from) => ({ ...character, data: { from } }),';
    writeFileSync(source, readFileSync(source, 'utf8').replace('definePlugin({', `definePlugin({\n${hook}`));
    writeSnapshot(plugin, '0.3.0', 'retired');
    writeSnapshot(plugin, '0.4.0', 'pip');
    writeSnapshot(plugin, '0.4.0', 'hazel');

    await expect(releasePlugin(plugin)).resolves.toMatch(/^mausritter 0\.5\.0: 2 snapshots written to /);

    expect(readdirSync(snapshotsOf(plugin)).sort()).toEqual(['hazel.json', 'pip.json']);
    expect(readSnapshot(plugin, 'pip').data).toEqual({ from: '0.4.0' });
    expect(readFileSync(join(snapshotsOf(plugin), 'pip.json'), 'utf8')).toMatch(/^\{\n {2}"systemId".*\n\}\n$/s);
  });

  it('keeps the snapshots that are there and writes nothing the second time', async () => {
    const plugin = pluginAt();
    writeSnapshot(plugin, '0.4.0', 'pip');
    writeSnapshot(plugin, '0.4.0', 'hazel');
    const own = writeSnapshot(plugin, version, 'pip', { data: { own: true } });
    const before = readFileSync(own, 'utf8');

    await expect(releasePlugin(plugin)).resolves.toContain(': 1 snapshots written to ');
    await expect(releasePlugin(plugin)).resolves.toContain(': all 2 snapshots are in ');

    expect(readFileSync(own, 'utf8')).toBe(before);
  });

  it('accepts a first release with a snapshot written by hand', async () => {
    const plugin = pluginAt();
    writeSnapshot(plugin, version, 'pip');

    await expect(releasePlugin(plugin)).resolves.toContain(': all 1 snapshots are in ');
  });

  it('asks for a character when there is no snapshot at all', async () => {
    const plugin = pluginAt();

    await expect(releasePlugin(plugin)).rejects.toThrow('has no character snapshots');
    expect(existsSync(join(plugin, 'migrations'))).toBe(false);
  });

  it('refuses a prerelease before it builds', async () => {
    const plugin = pluginAt('0.5.0-next.1');
    writeSnapshot(plugin, '0.4.0', 'pip');

    await expect(releasePlugin(plugin)).rejects.toThrow('0.5.0-next.1 is no release version');
    expect(existsSync(join(plugin, 'dist'))).toBe(false);
  });

  it('writes nothing when a test fails', async () => {
    const plugin = pluginAt();
    writeSnapshot(plugin, '0.4.0', 'pip');
    writeSnapshot(plugin, '0.4.0', 'no-body', { entries: [] });

    await expect(releasePlugin(plugin)).rejects.toThrow('missing-body');
    expect(existsSync(snapshotsOf(plugin))).toBe(false);
  });
});
