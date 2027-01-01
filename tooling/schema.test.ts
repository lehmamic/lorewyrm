import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { schemaErrors } from '../src/packages/cli/src/schema-errors.ts';
import { verifyPluginMigrations } from '../src/packages/plugin-api/src/testing/migrations.ts';
import { findPluginDirectories } from '../src/packages/plugin-api/src/testing/repository.ts';

const plugins = findPluginDirectories();

const outputDefinition = {
  deriveStats: 'DerivedStats',
  resolveRoll: 'RollResult',
  validateChoices: 'ChoiceIssues',
  migrate: 'CharacterDraft',
  describeRolls: 'RollDescriptions',
  difficulty: 'DifficultyResult',
  options: 'StepOptions',
  validateStep: 'StepIssues',
  readStatblock: 'StatblockData',
  describeStatblock: 'StatblockView',
  describeOptions: 'OptionDescriptions',
  migrateStatblock: 'StatblockData',
  statblockChoices: 'StatblockChoices',
  crafting: 'CraftingRecipes',
  holding: 'HoldingAnswer',
  hazard: 'HazardAnswer',
  additionTerms: 'AdditionTerms',
} as const;

const inputDefinition = {
  deriveStats: 'CharacterDraft',
  resolveRoll: 'RollRequest',
  validateChoices: 'CharacterDraft',
  advanceCost: 'AdvanceRequest',
  migrate: 'MigrateRequest',
  describeRolls: 'RollDescriptionRequest',
  difficulty: 'DifficultyRequest',
  options: 'StepRequest',
  validateStep: 'StepRequest',
  readStatblock: 'StatblockReadRequest',
  describeStatblock: 'StatblockDescribeRequest',
  describeOptions: 'OptionDescriptionRequest',
  migrateStatblock: 'MigrateStatblockRequest',
  statblockChoices: 'StatblockReadRequest',
  crafting: 'CraftingRequest',
  holding: 'HoldingRequest',
  hazard: 'HazardRequest',
  additionTerms: 'AdditionTermsRequest',
} as const;

function readBuilt(directory: string, file: string): unknown {
  return JSON.parse(readFileSync(`${directory}/dist/${file}`, 'utf8'));
}

describe('the v1 schema', () => {
  it.each(plugins.map((plugin) => [plugin.bundle.manifest.id, plugin] as const))(
    'accepts manifest, pack and golden cases of %s',
    (_, plugin) => {
      expect(schemaErrors('PluginManifest', readBuilt(plugin.directory, 'manifest.json'))).toEqual([]);
      expect(schemaErrors('PluginPack', readBuilt(plugin.directory, 'pack.json'))).toEqual([]);
      expect(schemaErrors('GoldenCases', plugin.golden)).toEqual([]);
    },
  );

  it('accepts words as values and refuses a print part of an unknown kind', () => {
    const block = (kind: string) => ({ id: 'a', x: 0, y: 0, width: 1, height: 1, parts: [{ kind }] });
    const print = (kind: string) => ({ pages: [{ width: 10, height: 10, blocks: [block(kind)] }] });

    expect(schemaErrors('DerivedStats', { values: {}, texts: { size: { en: 'Small', de: 'Klein' } } })).toEqual([]);
    expect(schemaErrors('DerivedStats', { values: {}, texts: { size: 'Small' } })).not.toEqual([]);
    expect(schemaErrors('SheetPrint', print('entries'))).toEqual([]);
    expect(schemaErrors('SheetPrint', print('picture'))).not.toEqual([]);
  });

  it.each(
    plugins
      .filter((plugin) => plugin.bundle.manifest.api.startsWith('1.'))
      .map((plugin) => [plugin.bundle.manifest.id, plugin] as const),
  )('accepts the inputs and outputs of the golden cases of %s', (_, plugin) => {
    for (const testCase of plugin.golden) {
      expect(schemaErrors(inputDefinition[testCase.operation], testCase.input), testCase.name).toEqual([]);
      if (testCase.expected !== undefined && testCase.operation !== 'advanceCost') {
        expect(schemaErrors(outputDefinition[testCase.operation], testCase.expected), testCase.name).toEqual([]);
      }
    }
  });

  it.each(
    plugins
      .filter((plugin) => plugin.snapshots.length > 0)
      .map((plugin) => [plugin.bundle.manifest.id, plugin] as const),
  )('accepts the character snapshots of %s, their migrated state, issues and stats', (_, plugin) => {
    const { bundle, compendium, snapshots } = plugin;
    expect(verifyPluginMigrations(bundle, snapshots, { compendium, schemaErrors }).failures).toEqual([]);
  });

  it('accepts running crafting work and refuses work that cannot go on', () => {
    const work = { entry: 'test:gear:rope', cost: { amount: 3, currency: 'bits' }, days: 5, done: 0 };
    const play = (one: object, id = 'rope-1') => ({ crafting: { [id]: one } });

    expect(schemaErrors('CharacterPlay', play(work))).toEqual([]);
    expect(schemaErrors('CharacterPlay', play({ ...work, quantity: 4, helpers: 2, pace: [2, 3] }))).toEqual([]);
    expect(schemaErrors('CharacterPlay', play({ ...work, days: 0 }))).not.toEqual([]);
    expect(schemaErrors('CharacterPlay', play({ ...work, done: -1 }))).not.toEqual([]);
    expect(schemaErrors('CharacterPlay', play({ ...work, pace: [] }))).not.toEqual([]);
    expect(schemaErrors('CharacterPlay', play({ entry: work.entry, days: 5, done: 0 }))).not.toEqual([]);
    expect(schemaErrors('CharacterPlay', play(work, 'Rope 1'))).not.toEqual([]);
  });

  it('accepts a running holding and refuses a facility or a turn that makes no sense', () => {
    const small = { id: 'small', name: { en: 'Small' } };
    const facility = { entry: 'test:room:forge', size: small };
    const name = { en: 'Smelt' };
    const order = { facility: 'forge-1', entry: 'test:room:forge', name, left: 0 };
    const play = (holding: object) => schemaErrors('CharacterPlay', { holding });

    expect(
      play({
        called: 2,
        facilities: {
          'forge-1': {
            ...facility,
            build: { size: { ...small, id: 'large' }, days: 20, done: 7 },
            order: { id: 'smelt', name, days: 7, done: 0, yields: [{ money: '2d6', times: 10, currency: 'bits' }] },
          },
        },
        turns: {
          1: {
            days: 7,
            orders: [
              { ...order, cost: { amount: 3, currency: 'bits' }, results: [{ entry: 'test:gear:bar', count: 2 }] },
            ],
            built: [facility],
            event: { table: 'test:table:news', results: [{ text: { en: 'Rain' } }] },
          },
        },
        partners: { 'Q2hhcmFjdGVyOjE=': true },
      }),
    ).toEqual([]);
    expect(play({ called: -1 })).not.toEqual([]);
    expect(play({ facilities: { 'forge-1': { entry: 'test:room:forge' } } })).not.toEqual([]);
    expect(play({ turns: { 0: { days: 7 } } })).not.toEqual([]);
    expect(play({ turns: { 1: {} } })).not.toEqual([]);
    expect(play({ partners: { 'Q2hhcmFjdGVyOjE=': false } })).not.toEqual([]);
  });

  it('rejects a choice written as text', () => {
    const entry = {
      id: 'dnd-2024:background:sage',
      type: 'background',
      name: { en: 'Sage' },
      choices: [{ id: 'equipment', type: 'text', text: 'Choose A or B' }],
    };

    expect(schemaErrors('Entry', entry)).not.toEqual([]);
  });

  it('rejects system specific fields outside data', () => {
    const entry = { id: 'dnd-2024:class:fighter', type: 'class', name: { en: 'Fighter' } };

    expect(schemaErrors('Entry', { ...entry, hitDie: 10 })).not.toEqual([]);
    expect(schemaErrors('Entry', { ...entry, data: { hitDie: 10 } })).toEqual([]);
  });

  it('rejects a pick without options or a filter', () => {
    const choice = { id: 'skills', type: 'pick', count: 2 };

    expect(schemaErrors('Choice', choice)).not.toEqual([]);
    expect(schemaErrors('Choice', { ...choice, from: { types: ['skill'] } })).toEqual([]);
  });

  it('rejects a manifest without German or with a bad version', () => {
    const manifest = readBuilt(plugins[0]!.directory, 'manifest.json') as Record<string, unknown>;

    expect(schemaErrors('PluginManifest', { ...manifest, languages: ['en'] })).not.toEqual([]);
    expect(schemaErrors('PluginManifest', { ...manifest, version: '1.0' })).not.toEqual([]);
    expect(schemaErrors('PluginManifest', { ...manifest, api: '1' })).not.toEqual([]);
  });

  it('accepts the texts and option states of API 1.19 and refuses unknown names', () => {
    const description = { en: 'Text', de: 'Text' };
    const choice = {
      id: 'bond',
      type: 'pick',
      count: 1,
      description,
      options: [{ id: 'oath', description }],
    };
    const state = {
      description: 'Text',
      options: { oath: { description: 'Text', group: { order: 1, label: 'Vows' }, confirm: { title: 'Sure?' } } },
      limits: [{ options: ['oath'], max: 0, reason: 'Not for you.' }],
      owned: [{ id: 'lore', label: 'Lore', origin: 'Species', description: 'From level 5' }],
    };
    const offered = { states: { 'demo:class:warden#bond': state }, offer: state };
    const withState = (changed: object) => ({ offer: { ...state, ...changed } });

    expect(schemaErrors('Choice', choice)).toEqual([]);
    expect(schemaErrors('StepOptions', offered)).toEqual([]);
    expect(schemaErrors('Choice', { ...choice, options: [{ id: 'oath', locked: true }] })).not.toEqual([]);
    expect(schemaErrors('StepOptions', { states: { bond: state } })).not.toEqual([]);
    expect(schemaErrors('StepOptions', withState({ locked: ['oath'] }))).not.toEqual([]);
    expect(schemaErrors('StepOptions', withState({ options: { oath: { locked: true } } }))).not.toEqual([]);
    expect(schemaErrors('StepOptions', withState({ limits: [{ options: ['oath'], max: 1 }] }))).not.toEqual([]);
    expect(schemaErrors('StepOptions', withState({ limits: [{ ...state.limits[0], max: -1 }] }))).not.toEqual([]);
    expect(schemaErrors('StepOptions', withState({ owned: [{ id: 'lore', label: 'Lore' }] }))).not.toEqual([]);
  });

  it('accepts the entry of a value since API 1.25 and refuses what is no entry id', () => {
    const value = { label: { en: 'Dusk sight (ft.)' } };

    expect(schemaErrors('ValueDefinition', { ...value, entry: 'demo:rule:dusk-sight' })).toEqual([]);
    expect(schemaErrors('ValueDefinition', { ...value, entry: 'dusk-sight' })).not.toEqual([]);
    expect(schemaErrors('ValueDefinition', { ...value, entry: ['demo:rule:dusk-sight'] })).not.toEqual([]);
  });

  it('accepts the rule options and additions of API 1.21 and refuses unknown names', () => {
    const label = { en: 'Label' };
    const option = { id: 'rare', label, description: label, default: false };
    const kind = { id: 'tongue', label, from: { types: ['tongue'] }, as: 'speaker' };
    const character = { systemId: 'x', values: {}, choices: {}, entries: [], additions: [{ id: 'x:tongue:a' }] };
    const kept = { choices: { 'create#tongue': { entries: ['x:tongue:a'] } }, entries: ['x:crew:a'] };
    const request = { workflow: 'change', step: 'tongue', character, ruleOptions: { rare: true }, kept };
    const limit = { options: ['x:tongue:a'], max: 0, reason: 'No.', sparesKept: true };
    const pack = (changed: object) => ({ entries: [], ruleOptions: [option], additionKinds: [kind], ...changed });

    expect(schemaErrors('PluginPack', pack({}))).toEqual([]);
    expect(schemaErrors('CharacterDraft', character)).toEqual([]);
    expect(schemaErrors('StepRequest', request)).toEqual([]);
    expect(schemaErrors('StepOptions', { offer: { limits: [limit] } })).toEqual([]);
    expect(schemaErrors('PluginPack', pack({ ruleOptions: [{ ...option, default: undefined }] }))).not.toEqual([]);
    expect(schemaErrors('PluginPack', pack({ ruleOptions: [{ ...option, description: undefined }] }))).not.toEqual([]);
    expect(schemaErrors('PluginPack', pack({ additionKinds: [{ ...kind, from: undefined }] }))).not.toEqual([]);
    expect(schemaErrors('PluginPack', pack({ additionKinds: [{ ...kind, note: 'x' }] }))).not.toEqual([]);
    expect(schemaErrors('StepRequest', { ...request, ruleOptions: { rare: 'yes' } })).not.toEqual([]);
    expect(schemaErrors('StepRequest', { ...request, kept: { choices: {} } })).not.toEqual([]);
    expect(schemaErrors('StepOptions', { offer: { limits: [{ ...limit, sparesKept: 1 }] } })).not.toEqual([]);
  });

  it('accepts the actions and changeable choices of API 1.22 and limits them', () => {
    const label = { en: 'Label' };
    const action = { id: 'oar', label, group: 'deed', properties: label, description: label, rolls: ['oar'] };
    const sheet = {
      sections: [{ id: 'a', label, fields: [{ id: 'a', widget: 'actions', bind: 'actions' }] }],
      actionGroups: [{ id: 'deed', label }],
      print: {
        pages: [
          {
            width: 10,
            height: 10,
            blocks: [{ id: 'a', x: 0, y: 0, width: 1, height: 1, parts: [{ kind: 'actions' }] }],
          },
        ],
      },
    };
    const pick = { id: 'style', type: 'pick', count: 1, options: [{ id: 'oar' }], changeAt: ['night'] };
    const stats = (changed: object) => ({ values: {}, actions: [{ ...action, ...changed }] });

    expect(schemaErrors('PluginPack', { entries: [], sheet })).toEqual([]);
    expect(schemaErrors('Choice', pick)).toEqual([]);
    expect(schemaErrors('Choice', { ...pick, changeAt: [] })).not.toEqual([]);
    expect(schemaErrors('Choice', { id: 'a', type: 'assign', targets: ['a'], changeAt: ['night'] })).not.toEqual([]);
    expect(schemaErrors('DerivedStats', stats({ resource: 'breath', entry: 'x:crew:a' }))).toEqual([]);
    expect(schemaErrors('DerivedStats', stats({ label: undefined }))).not.toEqual([]);
    expect(schemaErrors('DerivedStats', stats({ label: { de: 'Ruder' } }))).not.toEqual([]);
    expect(schemaErrors('DerivedStats', stats({ label: { en: 'a'.repeat(301) } }))).not.toEqual([]);
    expect(schemaErrors('DerivedStats', stats({ description: { en: 'a'.repeat(1001) } }))).not.toEqual([]);
    expect(schemaErrors('DerivedStats', stats({ dice: '1d6' }))).not.toEqual([]);
    expect(schemaErrors('DerivedStats', { values: {}, actions: Array(101).fill(action) })).not.toEqual([]);
  });

  it('accepts group resources, a table field, role labels and explained badges of API 1.33 and limits them', () => {
    const group = { id: 'post', label: { en: 'Post' } };
    const table = {
      id: 'calls',
      widget: 'entries',
      bind: 'entries.call',
      table: true,
      roleLabels: { always: { en: 'always' } },
    };
    const badge = { id: 'held', label: { en: 'Held' }, path: 'held' };

    expect(schemaErrors('StatsGroup', { ...group, resources: ['breath', 'calls.first'] })).toEqual([]);
    expect(schemaErrors('StatsGroup', { ...group, resources: 'breath' })).not.toEqual([]);
    expect(schemaErrors('SheetField', table)).toEqual([]);
    expect(schemaErrors('SheetField', { ...table, table: 'yes' })).not.toEqual([]);
    expect(schemaErrors('SheetField', { ...table, roleLabels: {} })).not.toEqual([]);
    expect(schemaErrors('SheetField', { ...table, roleLabels: { always: 'always' } })).not.toEqual([]);
    expect(schemaErrors('EntryViewBadge', { ...badge, entry: 'x:rule:held' })).toEqual([]);
    expect(schemaErrors('EntryViewBadge', { ...badge, description: { en: 'Ends.' } })).toEqual([]);
    expect(schemaErrors('EntryViewBadge', { ...badge, entry: 'held' })).not.toEqual([]);
    expect(schemaErrors('EntryViewBadge', { ...badge, description: { de: 'Endet.' } })).not.toEqual([]);
  });

  it('accepts the section of a text field and the widget aliases of API 1.30 and limits them', () => {
    const field = { id: 'eyes', label: { en: 'Eyes' } };
    const names = { id: 'names', widget: 'aliases', bind: 'aliases' };

    expect(schemaErrors('WorkflowField', { ...field, section: 'body' })).toEqual([]);
    expect(schemaErrors('WorkflowField', { ...field, section: 'The body' })).not.toEqual([]);
    expect(schemaErrors('SheetField', names)).toEqual([]);
    expect(schemaErrors('SheetField', { ...names, widget: 'alias' })).not.toEqual([]);
  });

  it('accepts the recharges of a resource of API 1.29 and limits them', () => {
    const stats = (resource: object) =>
      schemaErrors('DerivedStats', { values: {}, resources: { calls: { max: 3, ...resource } } });
    const some = { rest: 'breather', amount: 1 };
    const all = { rest: 'night', amount: 'all' };

    expect(stats({ recharges: [some, all] })).toEqual([]);
    expect(stats({ recharges: [some] })).toEqual([]);
    expect(stats({ recharge: 'night' })).toEqual([]);
    expect(stats({ recharges: [] })).not.toEqual([]);
    expect(stats({ recharges: [{ ...some, amount: 0 }] })).not.toEqual([]);
    expect(stats({ recharges: [{ ...some, amount: 1.5 }] })).not.toEqual([]);
    expect(stats({ recharges: [{ ...some, amount: 'half' }] })).not.toEqual([]);
    expect(stats({ recharges: [{ amount: 1 }] })).not.toEqual([]);
    expect(stats({ recharges: [{ rest: 'breather' }] })).not.toEqual([]);
    expect(stats({ recharges: [{ ...some, dice: '1d4' }] })).not.toEqual([]);
    expect(stats({ recharge: 'night', recharges: [some] })).not.toEqual([]);
  });

  it('accepts feature, list, changes and groups of API 1.28 and limits them', () => {
    const pick = { id: 'style', type: 'pick', count: 1, options: [{ id: 'oar' }] };
    const changes = [{ at: 'night', count: 1, feature: 'x:feature:calls' }, { at: 'grow' }];
    const group = { id: 'post', label: { en: 'Post' } };

    expect(schemaErrors('Choice', { ...pick, changes, list: 'calls', feature: 'x:feature:calls' })).toEqual([]);
    expect(schemaErrors('Choice', { ...pick, changes, changeAt: ['night'] })).not.toEqual([]);
    expect(schemaErrors('Choice', { ...pick, changes: [] })).not.toEqual([]);
    expect(schemaErrors('Choice', { ...pick, changes: [{ count: 1 }] })).not.toEqual([]);
    expect(schemaErrors('Choice', { ...pick, changes: [{ at: 'night', count: 0 }] })).not.toEqual([]);
    expect(schemaErrors('Choice', { ...pick, changes: [{ at: 'night', rest: 'night' }] })).not.toEqual([]);
    expect(schemaErrors('Choice', { ...pick, feature: 'calls' })).not.toEqual([]);
    expect(
      schemaErrors('DerivedStats', { values: {}, groups: [group], entries: [{ id: 'x:feature:a', group: 'post' }] }),
    ).toEqual([]);
    expect(schemaErrors('DerivedStats', { values: {}, groups: [{ id: 'post' }] })).not.toEqual([]);
  });

  it('accepts the note of API 1.64 at a resource and at an entry', () => {
    const note = { en: 'Chosen: [Oar](entry:x:tool:oar).', de: 'Gewählt: [Ruder](entry:x:tool:oar).' };
    const stats = (added: object) => ({
      values: {},
      resources: { sparks: { max: 1, ...added } },
      entries: [{ id: 'x:feature:a', ...added }],
    });

    expect(schemaErrors('DerivedStats', stats({ note }))).toEqual([]);
    expect(schemaErrors('DerivedStats', stats({ note: { de: 'Ohne Englisch' } }))).not.toEqual([]);
    expect(schemaErrors('DerivedStats', stats({ notes: note }))).not.toEqual([]);
  });

  it('accepts the terms of an addition kind, held entries and item contents of API 1.65', () => {
    const roll = { label: 'Nerve', target: 12, loses: ['item'] };
    const way = { id: 'sheet', label: 'From a sheet', cost: { amount: 5, currency: 'shells' }, days: 2 };
    const terms = (entry: object) => ({ offered: true, entries: { 'x:tune:a': entry } });
    const coin = { key: 'shells', label: { en: 'sh' }, value: 1 };
    const kind = { id: 'tune', label: { en: 'Tune' }, from: { types: ['tune'] }, terms: true, currencies: [coin] };
    const contents = { items: { types: ['sheet'] }, holds: { types: ['tune'] }, label: { en: 'Tune' } };

    expect(schemaErrors('AdditionTerms', terms({ ways: [{ ...way, consumes: 'sheet-1', roll }] }))).toEqual([]);
    expect(schemaErrors('AdditionTerms', terms({ locked: 'Too high for you.' }))).toEqual([]);
    expect(schemaErrors('AdditionTerms', { offered: false })).toEqual([]);
    expect(schemaErrors('AdditionTerms', terms({ ways: [] }))).not.toEqual([]);
    expect(schemaErrors('AdditionTerms', terms({ locked: 'No.', ways: [way] }))).not.toEqual([]);
    expect(
      schemaErrors('AdditionTerms', terms({ ways: [{ ...way, roll: { ...roll, loses: ['entry'] } }] })),
    ).not.toEqual([]);
    expect(schemaErrors('AdditionTerms', terms({ ways: [{ ...way, roll: { ...roll, target: 1.5 } }] }))).not.toEqual(
      [],
    );
    const character = { systemId: 'x', values: {}, choices: {}, entries: [] };
    expect(schemaErrors('AdditionTermsRequest', { character, kind: 'tune', entries: [] })).toEqual([]);
    expect(schemaErrors('PluginPack', { entries: [], additionKinds: [kind], itemContents: [contents] })).toEqual([]);
    expect(schemaErrors('PluginPack', { entries: [], itemContents: [{ ...contents, label: undefined }] })).not.toEqual(
      [],
    );
    expect(schemaErrors('Inventory', { 'sheet-1': { entry: 'x:sheet:a', quantity: 1, holds: 'x:tune:a' } })).toEqual(
      [],
    );
    expect(schemaErrors('Inventory', { 'sheet-1': { name: 'Page', quantity: 1, holds: 'x:tune:a' } })).not.toEqual([]);
  });

  it('accepts general actions, range, marks and alternative damage of API 1.27 and limits them', () => {
    const label = { en: 'Label' };
    const entryMark = { label, entry: 'x:feature:balanced' };
    const textMark = { label, description: label };
    const action = { id: 'oar', label, general: true, range: label, marks: [entryMark, textMark] };
    const stats = (changed: object) => ({ values: {}, actions: [{ ...action, ...changed }] });
    const damage = { id: 'two-handed', type: 'damage', text: '1d10', alternative: true };

    expect(schemaErrors('DerivedStats', stats({}))).toEqual([]);
    expect(schemaErrors('DerivedStats', stats({ marks: Array(20).fill(textMark) }))).toEqual([]);
    expect(schemaErrors('RollDescriptions', [{ id: 'oar', type: 'attack', text: '1d20', damage: [damage] }])).toEqual(
      [],
    );
    expect(schemaErrors('DerivedStats', stats({ marks: Array(21).fill(textMark) }))).not.toEqual([]);
    expect(schemaErrors('DerivedStats', stats({ marks: [{ ...entryMark, ...textMark }] }))).not.toEqual([]);
    expect(schemaErrors('DerivedStats', stats({ marks: [{ label }] }))).not.toEqual([]);
    expect(schemaErrors('DerivedStats', stats({ marks: [{ entry: entryMark.entry }] }))).not.toEqual([]);
    expect(schemaErrors('DerivedStats', stats({ marks: [{ label, entry: 'balanced' }] }))).not.toEqual([]);
    expect(
      schemaErrors('DerivedStats', stats({ marks: [{ label, description: { en: 'a'.repeat(1001) } }] })),
    ).not.toEqual([]);
    expect(schemaErrors('DerivedStats', stats({ range: '5 ft.' }))).not.toEqual([]);
    expect(schemaErrors('DerivedStats', stats({ general: 'yes' }))).not.toEqual([]);
  });

  it('takes a header block as a section or a part, never both', () => {
    const layout = (block: object) => ({ rows: [{ columns: [{ id: 'all', blocks: [block] }] }] });
    const header = (block: object) => schemaErrors('SheetHeader', { layout: layout(block) });

    expect(header({ section: 'who' })).toEqual([]);
    expect(header({ part: 'avatar' })).toEqual([]);
    expect(header({ section: 'who', part: 'avatar' })).not.toEqual([]);
    expect(header({ part: 'portrait' })).not.toEqual([]);
  });

  it('rejects a float in derived stats and a roll result without dice', () => {
    expect(schemaErrors('DerivedStats', { values: { armorClass: 12.5 } })).not.toEqual([]);
    expect(schemaErrors('RollResult', { type: 'check', total: 3, outcome: null })).not.toEqual([]);
  });

  it('accepts an owned option that can be chosen again, since API 1.38', () => {
    const offer = (owned: object) =>
      schemaErrors('StepOptions', { offer: { owned: [{ id: 'rope', label: 'Rope', origin: 'Kit', ...owned }] } });

    expect(offer({ repeatable: true })).toEqual([]);
    expect(offer({ repeatable: 'yes' })).not.toEqual([]);
    expect(offer({ again: true })).not.toEqual([]);
  });

  it('covers every choice, grant and roll type of the vocabulary', () => {
    const schema = JSON.parse(
      readFileSync(`${import.meta.dirname}/../src/packages/plugin-api/schema/v1/system-api.schema.json`, 'utf8'),
    ) as {
      $defs: Record<string, { properties: { type: { enum: string[] } } }>;
    };

    expect(schema.$defs.Choice!.properties.type.enum).toEqual(['pick', 'assign', 'roll', 'table', 'budget']);
    expect(schema.$defs.Roll!.properties.type.enum).toEqual([
      'attack',
      'save',
      'check',
      'damage',
      'duality',
      'roll-under',
      'pool',
    ]);
    expect(schema.$defs.Grant!.properties.type.enum).toEqual(['entry', 'value', 'resource', 'currency', 'choice']);
  });

  it('accepts the sheet, workflow and theme additions of API 1.3 and refuses unknown names', () => {
    const label = { en: 'Label' };
    const colour = { dark: '#d13438', light: '#b3261e' };
    const pack = {
      entries: [],
      values: { str: { label, abbreviation: label, min: 3, max: 20, default: 10 } },
      sheet: {
        tabs: [{ id: 'main', label }],
        sections: [
          {
            id: 'health',
            label,
            description: label,
            tab: 'main',
            fields: [
              { id: 'monitor', widget: 'condition-monitor', bind: 'values.damage', max: 'resources.monitor' },
              { id: 'slots', widget: 'slot-grid', bind: 'entries:body' },
              {
                id: 'shoot',
                widget: 'pool-roller',
                bind: 'values.firearms',
                action: { id: 'shoot', type: 'pool', pool: ['firearms'] },
              },
            ],
          },
        ],
      },
      workflows: [
        {
          id: 'rest',
          label,
          kind: 'rest',
          steps: [
            {
              id: 'heal',
              label,
              description: label,
              kind: 'choices',
              when: { value: 'level', min: 2 },
              choices: [{ id: 'dice', type: 'roll', dice: '1d6', targets: ['hp'] }],
            },
          ],
        },
      ],
      theme: { tokens: { accent: colour, 'accent-contrast': colour, 'surface-tint': colour }, headingFont: 'serif' },
    };

    expect(schemaErrors('PluginPack', pack)).toEqual([]);
    expect(schemaErrors('PluginPack', { ...pack, theme: { headingFont: 'Comic Sans' } })).not.toEqual([]);
    expect(schemaErrors('PluginPack', { ...pack, theme: { tokens: { danger: colour } } })).not.toEqual([]);
    expect(schemaErrors('PluginPack', { ...pack, theme: { logo: 'logo.png' } })).not.toEqual([]);
    expect(schemaErrors('PluginPack', { ...pack, values: { str: { min: 3 } } })).not.toEqual([]);
    expect(schemaErrors('SheetField', { id: 'x', widget: 'map', bind: 'values.x' })).not.toEqual([]);
  });

  it('accepts the display tokens of API 1.18 and refuses other names and half colors', () => {
    const colour = { dark: '#d13438', light: '#b3261e' };
    const errorsOf = (tokens: unknown) => schemaErrors('PluginPack', { entries: [], theme: { tokens } });

    expect(
      errorsOf({ surface: colour, border: colour, divider: colour, header: colour, 'header-text': colour }),
    ).toEqual([]);
    expect(errorsOf({ border: colour })).toEqual([]);
    expect(errorsOf({ divider: colour })).toEqual([]);
    expect(errorsOf({ 'header-text': colour })).not.toEqual([]);
    expect(errorsOf({ 'surface-2': colour })).not.toEqual([]);
    expect(errorsOf({ text: colour })).not.toEqual([]);
    expect(errorsOf({ surface: { dark: '#d13438' } })).not.toEqual([]);
    expect(schemaErrors('PluginPack', { entries: [], theme: { css: 'body {}' } })).not.toEqual([]);
  });

  it('accepts a sheet header of API 1.20 and refuses other places, no place and more than four of core', () => {
    const section = { id: 'main', label: { en: 'Main' }, fields: [{ id: 'str', widget: 'stat', bind: 'values.str' }] };
    const errorsOf = (header: unknown) =>
      schemaErrors('PluginPack', { entries: [], sheet: { sections: [section], header } });

    expect(errorsOf({ identity: 'a', progress: 'b', hitPoints: 'c', atZero: 'd', core: ['e', 'f', 'g', 'h'] })).toEqual(
      [],
    );
    expect(errorsOf({ progress: 'a' })).toEqual([]);
    expect(errorsOf({ portrait: 'a' })).not.toEqual([]);
    expect(errorsOf({})).not.toEqual([]);
    expect(errorsOf({ core: [] })).not.toEqual([]);
    expect(errorsOf({ core: ['a', 'b', 'c', 'd', 'e'] })).not.toEqual([]);
    expect(errorsOf({ identity: ['a'] })).not.toEqual([]);
  });

  it('accepts the icons of API 1.22 by name or path and refuses everything else', () => {
    const errorsOf = (icon: unknown) =>
      schemaErrors('SheetField', {
        id: 'c',
        widget: 'conditions',
        bind: 'conditions',
        icons: { 'x:condition:a': icon },
      });

    expect(errorsOf({ name: 'skull' })).toEqual([]);
    expect(errorsOf({ path: 'M4 4l16 16' })).toEqual([]);
    expect(errorsOf({ path: `M${'1 '.repeat(999)}1` })).toEqual([]);
    expect(errorsOf({ path: `M${'1 '.repeat(1000)}` })).not.toEqual([]);
    expect(errorsOf({ name: 'dragon' })).not.toEqual([]);
    expect(errorsOf({})).not.toEqual([]);
    expect(errorsOf({ name: 'skull', path: 'M4 4l16 16' })).not.toEqual([]);
    expect(errorsOf({ name: 'skull', color: 'red' })).not.toEqual([]);
    expect(errorsOf({ path: '' })).not.toEqual([]);
    expect(errorsOf({ path: 'L4 4' })).not.toEqual([]);
    expect(errorsOf({ path: '<path d="M4 4"/>' })).not.toEqual([]);
    expect(errorsOf({ path: 'M4 4 url(#a)' })).not.toEqual([]);
    expect(errorsOf('skull')).not.toEqual([]);
  });

  it('accepts the stat block additions of API 1.4 and refuses values that are no field', () => {
    const label = { en: 'Label' };
    const statblock = {
      entryTypes: ['monster'],
      fields: [
        { id: 'ac', label, widget: 'number', min: 0, max: 30, default: 10 },
        { id: 'cr', label, widget: 'select', options: [{ id: '1/4', label }], default: '1/4' },
        { id: 'abilities', label, widget: 'scores', options: [{ id: 'str', label }], marks: { id: 'saves', label } },
      ],
    };

    expect(schemaErrors('PluginPack', { entries: [], statblock })).toEqual([]);
    expect(schemaErrors('StatblockField', { id: 'ac', label, widget: 'slider' })).not.toEqual([]);
    expect(
      schemaErrors('StatblockData', {
        ac: 12,
        cr: '1/4',
        abilities: { str: { score: 10 } },
        saves: ['str'],
        skills: [],
      }),
    ).toEqual([]);
    expect(schemaErrors('StatblockData', { ac: 12.5 })).not.toEqual([]);
    expect(schemaErrors('StatblockData', { skills: [{ id: 'stealth' }] })).not.toEqual([]);
  });

  it('accepts the loot types of API 1.5', () => {
    expect(schemaErrors('PluginPack', { entries: [], loot: { entryTypes: ['weapon'] } })).toEqual([]);
    expect(schemaErrors('PluginPack', { entries: [], loot: { entryTypes: [] } })).not.toEqual([]);
    expect(schemaErrors('PluginPack', { entries: [], loot: { types: ['weapon'] } })).not.toEqual([]);
  });

  it('accepts the filter, text field and preview additions of API 1.6 and refuses empty ones', () => {
    const label = { en: 'Label' };
    const workflow = {
      id: 'create',
      label,
      preview: ['overview'],
      steps: [
        {
          id: 'details',
          label,
          kind: 'text',
          fields: [
            { id: 'story', label, multiline: true, maxLength: 4000 },
            { id: 'mood', label, options: [{ id: 'calm', label }] },
          ],
        },
      ],
    };

    expect(schemaErrors('Workflow', workflow)).toEqual([]);
    expect(schemaErrors('Workflow', { ...workflow, preview: [] })).not.toEqual([]);
    expect(schemaErrors('WorkflowField', { id: 'story' })).not.toEqual([]);
    expect(schemaErrors('EntryFilter', { types: ['spell'], anyTags: ['level-1', 'level-2'] })).toEqual([]);
    expect(schemaErrors('EntryFilter', { anyTags: [] })).not.toEqual([]);
  });

  it('accepts play values with items of both kinds and refuses negative use', () => {
    const play = {
      used: { hitPoints: 4 },
      values: { 'hitPoints.temp': 3 },
      conditions: { 'x:rule:dazed': 1 },
      overrides: { 'hitPoints.max': 20 },
      inventory: {
        'armor-mail': { entry: 'x:armor:mail', quantity: 1, equipped: true },
        map: { name: 'Old map', quantity: 1, note: 'Torn' },
      },
      notes: '**Met** the miller.',
    };

    expect(schemaErrors('CharacterPlay', play)).toEqual([]);
    expect(schemaErrors('CharacterPlay', {})).toEqual([]);
    expect(schemaErrors('CharacterPlay', { used: { hitPoints: -1 } })).not.toEqual([]);
    expect(schemaErrors('CharacterPlay', { conditions: { 'x:rule:dazed': 0 } })).not.toEqual([]);
    expect(schemaErrors('CharacterPlay', { inventory: { map: { quantity: 1 } } })).not.toEqual([]);
    expect(schemaErrors('CharacterPlay', { hitPoints: 3 })).not.toEqual([]);
  });

  it('requires a message on a step issue', () => {
    expect(schemaErrors('StepIssues', [{ code: 'missing', message: 'Choose a class.' }])).toEqual([]);
    expect(schemaErrors('StepIssues', [{ code: 'missing' }])).not.toEqual([]);
    expect(schemaErrors('StepOptions', { entries: ['x:class:a'], choices: [] })).toEqual([]);
  });
});

describe('prerequisites', () => {
  it('accepts nested all, any, not, value and has conditions', () => {
    expect(
      schemaErrors('Prerequisite', {
        all: [
          { value: 'str', min: 13 },
          { any: [{ has: 'dnd-2024:feature:spellcasting' }, { not: { value: 'level', min: 5 } }] },
        ],
      }),
    ).toEqual([]);
  });

  it.each([
    ['an unknown key', { ability: 'str', min: 13 }],
    ['an empty all', { all: [] }],
    ['a has without entry id', { has: 'spellcasting' }],
    ['two conditions in one object', { value: 'str', min: 13, has: 'dnd-2024:feat:alert' }],
  ])('rejects %s', (_, prerequisite) => {
    expect(schemaErrors('Prerequisite', prerequisite)).not.toEqual([]);
  });
});
