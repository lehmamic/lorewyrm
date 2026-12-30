import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { describe, expect, it, onTestFinished } from 'vitest';

import type { PluginBundle } from '../v1/contract.ts';
import type { CharacterDraft, Entry, PluginPack } from '../v1/schema-types.ts';
import { scriptBundle } from './fixtures.ts';
import { type CharacterSnapshot, readCharacterSnapshots, verifyPluginMigrations } from './migrations.ts';

type Workflows = NonNullable<PluginPack['workflows']>;

const label = { en: 'Label' };
const createWorkflow: Workflows[number] = {
  id: 'create',
  kind: 'create',
  label,
  steps: [{ id: 'body', kind: 'choices', label }],
};

function plugin(hooks = '', { version = '1.2.0', workflows = [createWorkflow] as Workflows } = {}): PluginBundle {
  const script = `definePlugin({
    deriveStats: () => ({ values: {} }),
    resolveRoll: () => ({ dice: [] }),
    ${hooks}
  });`;
  const { manifest, ...bundle } = scriptBundle('mouse', script);
  return { ...bundle, manifest: { ...manifest, version }, pack: { entries: [], workflows } };
}

function snapshot(version: string, name = 'pip', changes: Partial<CharacterDraft> = {}): CharacterSnapshot {
  return { version, name, character: { systemId: 'mouse', values: { str: 9 }, choices: {}, entries: [], ...changes } };
}

function folderWith(files: Record<string, string>): string {
  const folder = mkdtempSync(join(tmpdir(), 'snapshots-'));
  onTestFinished(() => rmSync(folder, { recursive: true, force: true }));
  for (const [file, content] of Object.entries(files)) {
    const path = join(folder, 'migrations/fixtures', file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
  return folder;
}

describe('readCharacterSnapshots', () => {
  it('sorts the versions as numbers and then the names', () => {
    const folder = folderWith({
      '1.10.0/b.json': '{}',
      '1.10.0/a.json': '{}',
      '1.9.0/c.json': '{}',
      '1.9.0/readme.txt': 'no snapshot',
      'readme.json': 'no snapshot',
    });

    expect(readCharacterSnapshots(folder).map(({ version, name }) => `${version}/${name}`)).toEqual([
      '1.9.0/c',
      '1.10.0/a',
      '1.10.0/b',
    ]);
  });

  it('finds nothing without the folder', () => {
    expect(readCharacterSnapshots(folderWith({}))).toEqual([]);
  });

  it('names the file that is no JSON', () => {
    expect(() => readCharacterSnapshots(folderWith({ '1.0.0/pip.json': '{' }))).toThrow(/pip\.json is no valid JSON/);
  });
});

describe('verifyPluginMigrations', () => {
  it('keeps the state without the hook migrate and checks it all the same', () => {
    const old = snapshot('1.0.0');

    expect(verifyPluginMigrations(plugin(), [old])).toEqual({
      failures: [],
      migrated: [{ ...old, migrated: old.character }],
    });

    const strict = plugin(`validateStep: () => [{ code: 'missing', choice: 'create#body', message: 'Choose.' }],`);
    expect(verifyPluginMigrations(strict, [old])).toEqual({
      failures: ['mouse / 1.0.0/pip: validateStep create/body: missing at create#body (Choose.)'],
      migrated: [],
    });
  });

  it('checks a snapshot with what it has, so that the plugin can spare its gap', () => {
    const sparing = plugin(`
      validateStep: ({ kept }) => kept && !kept.choices['create#body'] ? [] : [{ code: 'missing', message: 'Choose.' }],
    `);

    expect(verifyPluginMigrations(sparing, [snapshot('1.0.0', 'pip', { choices: {} })]).failures).toEqual([]);
  });

  it('migrates from the version of the folder, but not from the current one', () => {
    const bundle = plugin(`migrate: (character, from) => ({ ...character, data: { from } }),`);

    const { failures, migrated } = verifyPluginMigrations(bundle, [snapshot('1.0.0'), snapshot('1.2.0')]);

    expect(failures).toEqual([]);
    expect(migrated.map(({ migrated: character }) => character.data)).toEqual([{ from: '1.0.0' }, undefined]);
  });

  it('keeps the additions away from migrate and checks the migrated state with them', () => {
    const additions = [{ id: 'mouse:trinket:bell' }];
    const bundle = plugin(`
      migrate: (character) => ({ ...character, data: { saw: 'additions' in character }, additions: [] }),
      validateStep: ({ character }) => character.additions?.length ? [] : [{ code: 'missing', message: 'No bell.' }],
    `);

    const { failures, migrated } = verifyPluginMigrations(bundle, [snapshot('1.0.0', 'pip', { additions })]);

    expect(failures).toEqual([]);
    expect(migrated[0]!.migrated).toMatchObject({ additions, data: { saw: false } });
  });

  it('checks the migrated state, not the old one', () => {
    const bundle = plugin(`
      migrate: (character) => ({ ...character, values: { strength: character.values.str } }),
      validateStep: ({ character }) => character.values.strength ? [] : [{ code: 'missing', message: 'No strength.' }],
    `);

    expect(verifyPluginMigrations(bundle, [snapshot('1.0.0')]).failures).toEqual([]);
  });

  it('collects the failures of all snapshots', () => {
    const bundle = plugin(`
      migrate: (character) => { if (character.level === 1) throw new Error('no way'); return character; },
      validateStep: ({ character }) => character.level === 2 ? [{ code: 'missing', message: 'Choose.' }] : [],
      deriveStats: (character) => { if (character.level === 2) throw new Error('unknown entry'); return { values: {} }; },
    `);

    const { failures, migrated } = verifyPluginMigrations(bundle, [
      snapshot('1.0.0', 'one', { level: 1 }),
      snapshot('1.0.0', 'two', { level: 2 }),
      snapshot('1.1.0', 'three', { level: 3 }),
    ]);

    expect(failures).toEqual([
      expect.stringMatching(/^mouse \/ 1\.0\.0\/one: .*no way/),
      'mouse / 1.0.0/two: validateStep create/body: missing (Choose.)',
      expect.stringMatching(/^mouse \/ 1\.0\.0\/two: deriveStats: .*unknown entry/),
    ]);
    expect(migrated.map(({ name }) => name)).toEqual(['three']);
  });

  describe('with replaced ids', () => {
    const entry = (id: Entry['id'], replaces?: [Entry['id'], ...Entry['id'][]]): Entry => ({
      id,
      type: 'body',
      name: label,
      ...(replaces && { replaces }),
    });
    const seen = `
      migrate: (character) => ({ ...character, data: { ...character.data, seen: character.entries.map(({ id }) => id) } }),
    `;
    const renaming = (entries: Entry[], hooks = seen): PluginBundle => {
      const bundle = plugin(hooks);
      return { ...bundle, pack: { ...bundle.pack, entries } };
    };
    const migrated = (bundle: PluginBundle, changes: Partial<CharacterDraft>, compendium: Entry[] = []) => {
      const result = verifyPluginMigrations(bundle, [snapshot('1.0.0', 'pip', changes)], { compendium });
      expect(result.failures).toEqual([]);
      return result.migrated[0]!.migrated;
    };

    it('shows the hook the new ids of pack.json and of the compendium packs', () => {
      const bundle = renaming([entry('mouse:body:vole', ['mouse:body:mouse'])]);
      const entries = [{ id: 'mouse:body:mouse' }, { id: 'mouse:body:rat' }] as const;

      const character = migrated(bundle, { entries: [...entries] }, [entry('mouse:body:shrew', ['mouse:body:rat'])]);

      expect(character.data).toEqual({ seen: ['mouse:body:vole', 'mouse:body:shrew'] });
      expect(entries.map(({ id }) => id)).toEqual(['mouse:body:mouse', 'mouse:body:rat']);
    });

    it('rewrites a snapshot of the current version and one without the hook migrate too', () => {
      const bundle = renaming([entry('mouse:body:vole', ['mouse:body:mouse'])], '');
      const changes = { entries: [{ id: 'mouse:body:mouse' as const }] };

      const result = verifyPluginMigrations(bundle, [
        snapshot('1.0.0', 'old', changes),
        snapshot('1.2.0', 'current', changes),
      ]);

      expect(result.migrated.map(({ migrated: { entries } }) => entries)).toEqual([
        [{ id: 'mouse:body:vole' }],
        [{ id: 'mouse:body:vole' }],
      ]);
    });

    it('follows the rules of the server for keys, arrays and links', () => {
      const bundle = renaming([entry('mouse:body:vole', ['mouse:body:mouse', 'mouse:body:rat'])], '');

      const { data, choices } = migrated(bundle, {
        choices: { 'mouse:body:mouse#fur': { options: ['mouse:body:rat#grey'] } },
        data: {
          conditions: { 'mouse:body:mouse': 1, 'mouse:body:vole': 2 },
          merged: { 'mouse:body:mouse': 1, 'mouse:body:rat': 2 },
          list: ['mouse:body:mouse', 'mouse:body:vole', 'mouse:body:rat', 'other', 'other'],
          text: '[a](entry:mouse:body:mouse), <entry:mouse:body:rat>, [b]: entry:mouse:body:mouse\nentry:mouse:body:mouse',
          longer: ['mouse:body:mouse-king', 'a mouse:body:mouse', '[a](entry:mouse:body:mouse-king)'],
          other: [1, true, null],
        },
      });

      expect(choices).toEqual({ 'mouse:body:vole#fur': { options: ['mouse:body:vole#grey'] } });
      expect(data).toEqual({
        conditions: { 'mouse:body:vole': 2 },
        merged: { 'mouse:body:vole': 1 },
        list: ['mouse:body:vole', 'other', 'other'],
        text: '[a](entry:mouse:body:vole), <entry:mouse:body:vole>, [b]: entry:mouse:body:vole\nentry:mouse:body:mouse',
        longer: ['mouse:body:mouse-king', 'a mouse:body:mouse', '[a](entry:mouse:body:mouse-king)'],
        other: [1, true, null],
      });
    });

    it('stops at an entry that still exists', () => {
      const bundle = renaming([entry('mouse:body:vole', ['mouse:body:mouse'])]);
      const entries = [{ id: 'mouse:body:rat' }, { id: 'mouse:body:mouse' }] as CharacterDraft['entries'];

      const character = migrated(bundle, { entries }, [entry('mouse:body:mouse', ['mouse:body:rat'])]);

      expect(character.data).toEqual({ seen: ['mouse:body:mouse', 'mouse:body:mouse'] });
    });
  });

  it('gives validateStep the offered entries of a plugin that asks for them', () => {
    const { manifest, ...bundle } = plugin(
      `options: () => ({ choices: [{ key: 'create#own', choice: { id: 'own', type: 'pick', count: 1, from: { types: ['fur'] } } }] }),
      validateStep: ({ offered }) => [{ code: 'offered', message: JSON.stringify(offered) }],`,
    );
    const compendium: Entry[] = ['mouse:fur:red', 'mouse:fur:grey', 'mouse:body:vole'].map((id) => ({
      id: id as Entry['id'],
      type: id.split(':')[1]!,
      name: { en: id },
    }));
    const failuresOf = (offeredEntries: boolean) =>
      verifyPluginMigrations({ ...bundle, manifest: { ...manifest, offeredEntries } }, [snapshot('1.0.0')], {
        compendium,
      }).failures;

    expect(failuresOf(true)).toEqual([
      'mouse / 1.0.0/pip: validateStep create/body: offered ({"create#own":["mouse:fur:grey","mouse:fur:red"]})',
    ]);
    expect(failuresOf(false)).toEqual(['mouse / 1.0.0/pip: validateStep create/body: offered (undefined)']);
  });

  it('names the current entry of a former id in the filter of a choice', () => {
    const [step] = createWorkflow.steps;
    const count = 1;
    const choices: NonNullable<typeof step>['choices'] = [
      { id: 'named', type: 'pick', count, from: { ids: ['mouse:fur:old-red'] } },
      { id: 'without', type: 'pick', count, from: { types: ['fur'], exceptIds: ['mouse:fur:old-red'] } },
    ];
    const { manifest, ...bundle } = plugin(
      `validateStep: ({ offered }) => [{ code: 'offered', message: JSON.stringify(offered) }],`,
      { workflows: [{ ...createWorkflow, steps: [{ ...step!, choices }] }] },
    );
    const compendium: Entry[] = [
      { id: 'mouse:fur:red', type: 'fur', name: label, replaces: ['mouse:fur:old-red'] },
      { id: 'mouse:fur:grey', type: 'fur', name: label },
    ];

    const { failures } = verifyPluginMigrations(
      { ...bundle, manifest: { ...manifest, offeredEntries: true } },
      [snapshot('1.2.0')],
      { compendium },
    );

    expect(failures).toEqual([
      'mouse / 1.2.0/pip: validateStep create/body: offered ({"create#named":["mouse:fur:red"],"create#without":["mouse:fur:grey"]})',
    ]);
  });

  it('skips steps that do not apply and workflows that create no character', () => {
    const when = { value: 'pips', min: 1 };
    const [step] = createWorkflow.steps;
    const bundle = plugin(
      `validateStep: ({ workflow, step }) => [{ code: 'asked', message: workflow + '/' + step }],`,
      {
        workflows: [
          { ...createWorkflow, steps: [step!, { ...step!, id: 'rich', when }] },
          { ...createWorkflow, id: 'create-rich', when },
          { ...createWorkflow, id: 'level-up', kind: 'advance' },
          { id: 'other', label, steps: [step!] },
        ],
      },
    );

    expect(verifyPluginMigrations(bundle, [snapshot('1.0.0')]).failures).toEqual([
      'mouse / 1.0.0/pip: validateStep create/body: asked (create/body)',
    ]);
  });

  it.each([
    ['a newer version', snapshot('1.10.0'), 'the snapshot is newer than the plugin (1.2.0).'],
    ['a prerelease', snapshot('1.0.0-next.1'), 'the folder must be named like a release version (x.y.z).'],
    ['a folder that is no version', snapshot('v1'), 'the folder must be named like a release version (x.y.z).'],
    ['another plugin', snapshot('1.0.0', 'pip', { systemId: 'cat' }), 'the snapshot belongs to cat.'],
  ])('refuses a snapshot of %s', (_, refused, message) => {
    expect(verifyPluginMigrations(plugin(), [refused]).failures).toEqual([
      `mouse / ${refused.version}/pip: ${message}`,
    ]);
  });

  it('checks snapshot, migrated state, issues and stats against the schema of the caller', () => {
    const checked: string[] = [];
    const record = (definition: string) => {
      checked.push(definition);
      return [];
    };
    verifyPluginMigrations(plugin(), [snapshot('1.0.0')], { schemaErrors: record });
    expect(checked).toEqual(['CharacterDraft', 'CharacterDraft', 'StepIssues', 'DerivedStats']);

    const { failures, migrated } = verifyPluginMigrations(plugin(), [snapshot('1.0.0')], {
      schemaErrors: (definition) => (definition === 'DerivedStats' ? ['/values/str must be integer'] : []),
    });
    expect(failures).toEqual([
      'mouse / 1.0.0/pip: deriveStats: the result does not match the schema DerivedStats: /values/str must be integer',
    ]);
    expect(migrated).toEqual([]);
  });
});
