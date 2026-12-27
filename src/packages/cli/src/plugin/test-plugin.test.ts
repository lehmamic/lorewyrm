import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import type { ContentPack, PluginPack } from '@lorewyrm/plugin-api';

import {
  copyOfMausritter,
  copyOfMausritterThatNeedsADescription,
  copyOfMigrating,
  editJson,
  mausritterPack,
  temporaryFolder,
  writeSnapshot,
} from '../test/fixtures.ts';
import { testPlugin } from './test-plugin.ts';

type Cases = { name: string; expected?: unknown }[];

describe('testPlugin', () => {
  it('builds the plugin and counts the golden cases', async () => {
    await expect(testPlugin(copyOfMausritter())).resolves.toMatch(/^mausritter \S+: \d+ golden cases passed$/);
  });

  it('lists every failed case', async () => {
    const plugin = copyOfMausritter();
    editJson<Cases>(join(plugin, 'golden.json'), (cases) => {
      for (const testCase of cases.slice(0, 2)) {
        testCase.expected = { values: {} };
      }
    });

    const error = await testPlugin(plugin).then(
      () => '',
      (reason: Error) => reason.message,
    );

    expect(error.match(/^- mausritter \/ /gm)).toHaveLength(2);
  });

  it.each([
    ['a golden case', () => undefined, /^- mausritter \/ [^/]+: INVALID_ENTRY_ID: .*"owned"/m],
    [
      'a character of an earlier release',
      (plugin: string) => {
        editJson<Cases>(join(plugin, 'golden.json'), (cases) => cases.splice(0));
        writeSnapshot(plugin, '0.2.0', 'pip');
      },
      /^- mausritter \/ 0\.2\.0\/pip: deriveStats: INVALID_ENTRY_ID: .*"owned"/m,
    ],
  ])('refuses an id that is no entry id in %s', async (_, prepare, message) => {
    const plugin = copyOfMausritter();
    const source = join(plugin, 'src/system.ts');
    const system = readFileSync(source, 'utf8');
    const changed = system.replace(/(deriveStats[^{]*\{)/, "$1\n    host.entries.get('owned');");
    expect(changed).not.toBe(system);
    writeFileSync(source, changed);
    prepare(plugin);

    await expect(testPlugin(plugin)).rejects.toThrow(message);
  });

  it('migrates the snapshots of every release', async () => {
    const plugin = copyOfMausritter();
    writeSnapshot(plugin, '0.2.0', 'pip');
    writeSnapshot(plugin, '0.3.0', 'pip');
    writeSnapshot(plugin, '0.3.0', 'hazel');

    await expect(testPlugin(plugin)).resolves.toMatch(
      /: \d+ golden cases passed, 3 characters of 2 releases migrated$/,
    );
  });

  it('migrates snapshots with an entry that the plugin renamed', async () => {
    const plugin = copyOfMigrating();
    editJson<PluginPack>(join(plugin, 'pack.json'), ({ entries }) => {
      const hills = entries.find(({ id }) => id === 'migrating:origin:hills')!;
      Object.assign(hills, { id: 'migrating:origin:uplands', replaces: [hills.id] });
    });
    const golden = join(plugin, 'golden.json');
    writeFileSync(golden, readFileSync(golden, 'utf8').replaceAll('origin:hills', 'origin:uplands'));

    await expect(testPlugin(plugin)).resolves.toMatch(/characters of \d+ releases migrated$/);
  });

  it('migrates snapshots with an entry that a compendium pack renamed', async () => {
    const plugin = copyOfMausritter();
    const pack = join(plugin, 'compendium/mausritter-sample');
    cpSync(mausritterPack, pack, { recursive: true });
    editJson<ContentPack>(join(pack, 'pack.json'), ({ entries }) => {
      const spear = entries.find(({ id }) => id === 'mausritter:item:twig-spear')!;
      Object.assign(spear, { id: 'mausritter:item:reed-spear', replaces: [spear.id] });
    });
    const source = join(plugin, 'src/system.ts');
    const hook = `migrate: (character) => {
      if (character.data.weapon === 'mausritter:item:twig-spear') throw new Error('Unknown entry');
      return character;
    },`;
    writeFileSync(source, readFileSync(source, 'utf8').replace('definePlugin({', `definePlugin({\n${hook}`));
    writeSnapshot(plugin, '0.2.0', 'pip', { data: { weapon: 'mausritter:item:twig-spear' } });

    await expect(testPlugin(plugin)).resolves.toMatch(/, 1 characters of 1 releases migrated$/);
  });

  it('gives golden cases and migrations the description of a compendium entry', async () => {
    const plugin = copyOfMausritterThatNeedsADescription();
    writeSnapshot(plugin, '0.2.0', 'pip');

    await expect(testPlugin(plugin)).resolves.toMatch(/, 1 characters of 1 releases migrated$/);
  });

  it('migrates the snapshots to a prerelease in another output folder', async () => {
    const plugin = copyOfMausritter();
    const output = temporaryFolder();
    writeSnapshot(plugin, '0.2.0', 'pip');

    await expect(testPlugin(plugin, { prerelease: 'dev.1', output })).resolves.toMatch(
      /^mausritter \d+\.\d+\.\d+-dev\.1: \d+ golden cases passed, 1 characters of 1 releases migrated$/,
    );
    expect(existsSync(join(plugin, 'dist'))).toBe(false);
  });

  it('lists failed cases and failed snapshots together', async () => {
    const plugin = copyOfMausritter();
    editJson<Cases>(join(plugin, 'golden.json'), (cases) => {
      cases[0]!.expected = { values: {} };
    });
    writeSnapshot(plugin, '0.3.0', 'no-body', { entries: [] });
    writeSnapshot(plugin, '0.3.0', 'half-strength', { values: { str: 9.5 } });

    const error = await testPlugin(plugin).then(
      () => '',
      (reason: Error) => reason.message,
    );

    expect(error).toContain('- mausritter / mouse with a full pack is encumbered: ');
    expect(error).toContain('- mausritter / 0.3.0/no-body: validateStep create/body: missing-body');
    expect(error).toContain(
      '- mausritter / 0.3.0/half-strength: the snapshot does not match the schema CharacterDraft: /values/str must be integer',
    );
  });
});
