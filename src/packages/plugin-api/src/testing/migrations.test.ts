import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { describe, expect, it, onTestFinished } from 'vitest';

import type { PluginBundle } from '../v1/contract.ts';
import type { CharacterDraft, PluginPack } from '../v1/schema-types.ts';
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

  it('migrates from the version of the folder, but not from the current one', () => {
    const bundle = plugin(`migrate: (character, from) => ({ ...character, data: { from } }),`);

    const { failures, migrated } = verifyPluginMigrations(bundle, [snapshot('1.0.0'), snapshot('1.2.0')]);

    expect(failures).toEqual([]);
    expect(migrated.map(({ migrated: character }) => character.data)).toEqual([{ from: '1.0.0' }, undefined]);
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
