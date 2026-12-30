import { describe, expect, it } from 'vitest';

import { createFakeHost, verifyPluginContract, verifyPluginMigrations } from './testing/index.ts';
import { findPluginDirectories, testShims } from './testing/repository.ts';
import type { CharacterDraft, DerivedStats } from './v1/schema-types.ts';

const fighterOfFirstRelease: CharacterDraft = {
  systemId: 'dnd-2024',
  level: 1,
  values: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  choices: {
    'create#ability-method': { options: ['standard-array'] },
    'create#standard-array': { assign: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 } },
    'create#languages': { entries: ['dnd-2024:language:draconic', 'dnd-2024:language:dwarvish'] },
    'dnd-2024:class:fighter#weapon-mastery-1': {
      entries: ['dnd-2024:weapon:blowgun', 'dnd-2024:weapon:club', 'dnd-2024:weapon:dagger'],
    },
    'dnd-2024:class:fighter#skills': { entries: ['dnd-2024:skill:animal-handling', 'dnd-2024:skill:history'] },
    'dnd-2024:class:fighter#equipment': { options: ['b'] },
    'dnd-2024:feature:fighter-fighting-style#fighting-style': { entries: ['dnd-2024:feat:defense'] },
    'dnd-2024:background:soldier#ability-scores': { assign: { str: 1, dex: 1, con: 1 } },
    'dnd-2024:background:soldier#tool': { entries: ['dnd-2024:tool:dragonchess'] },
    'dnd-2024:background:soldier#equipment': { options: ['b'] },
  },
  entries: [{ id: 'dnd-2024:class:fighter' }, { id: 'dnd-2024:background:soldier' }, { id: 'dnd-2024:species:orc' }],
  data: { details: { alignment: 'lawful-good' } },
};

// Why: the zip of a release brings its golden cases, but not the characters of its earlier releases.
const plugins = findPluginDirectories().map((plugin) =>
  plugin.bundle.manifest.id === 'dnd-2024'
    ? { ...plugin, snapshots: [{ version: '1.0.0', name: 'fighter-level-1', character: fighterOfFirstRelease }] }
    : plugin,
);

function untestedHooks({ bundle, golden, snapshots }: (typeof plugins)[number]): string[] {
  let hooks: string[] = [];
  const definePlugin = (plugin: object) => {
    hooks = Object.keys(plugin);
  };
  new Function('definePlugin', bundle.script)(definePlugin);
  const covered = new Set<string>([
    ...golden.map((testCase) => testCase.operation),
    ...(snapshots.length > 0 ? ['migrate'] : []),
  ]);
  return hooks.filter((hook) => !covered.has(hook));
}

describe('plugin contract on the script host', () => {
  it('finds our own plugins and the fixtures', () => {
    expect(plugins.map((plugin) => plugin.bundle.manifest.id).sort()).toEqual(
      expect.arrayContaining([
        'charm-loom',
        'cinder-watch',
        'daggerheart',
        'dnd-2024',
        'ember-choir',
        'glass-orchard',
        'kite-yard',
        'knot-loft',
        'mausritter',
        'migrating',
        'moss-courier',
        'reed-ferry',
        'salt-ledger',
        'shadowrun-6',
        'tidewardens',
        'twin-trades',
        'v2-demo',
      ]),
    );
  });

  it.each(plugins.map((plugin) => [plugin.bundle.manifest.id, plugin] as const))('holds for %s', (_, plugin) => {
    const host = createFakeHost({ extraShims: [testShims.v2] });
    host.load(plugin.bundle);

    const failures = verifyPluginContract(plugin.bundle, plugin.golden, (bundle, testCase) =>
      host.call(bundle.manifest.id, testCase.operation, testCase.input, {
        seed: testCase.seed,
        locale: testCase.locale,
      }),
    );

    const migrations = verifyPluginMigrations(plugin.bundle, plugin.snapshots, {
      compendium: plugin.compendium,
      call: (operation, input) => host.call(plugin.bundle.manifest.id, operation, input),
    });

    expect([...failures, ...migrations.failures]).toEqual([]);
  });

  // Why: v2 names its hooks differently from the operations
  it.each(
    plugins
      .filter((plugin) => plugin.bundle.manifest.api.startsWith('1.'))
      .map((plugin) => [plugin.bundle.manifest.id, plugin] as const),
  )('tests every hook of %s', (_, plugin) => {
    expect(
      untestedHooks(plugin),
      'Add a case for these hooks to golden.json, or for migrate a character to migrations/fixtures/',
    ).toEqual([]);
  });

  it('keeps a state that cinder-watch locks, so that nothing is removed silently', () => {
    const plugin = plugins.find(({ bundle }) => bundle.manifest.id === 'cinder-watch')!;
    const host = createFakeHost();
    host.load(plugin.bundle);
    const horn = { entry: 'cinder-watch:gear:watch-horn', quantity: 1, states: { bonded: true } };

    const stats = host.call('cinder-watch', 'deriveStats', {
      systemId: 'cinder-watch',
      values: {},
      choices: {},
      entries: [],
      play: { inventory: { horn } },
    }) as DerivedStats;

    expect(stats.inventory?.['horn']).toMatchObject({
      states: { bonded: true },
      stateLocks: { bonded: { en: 'Needs the drilled Fire hook.' } },
    });
  });

  it('refuses choices of a stat block that a game master cannot settle', () => {
    const { bundle, golden } = plugins.find((plugin) => plugin.bundle.manifest.id === 'mausritter')!;
    const options = [{ id: 'oak' }, { id: 'oak' }];
    const broken = [
      { id: 'knack', count: 3, options },
      { id: 'knack', count: 1, options: [{ id: 'oak' }] },
    ];
    const testCase = { name: 'broken', operation: 'statblockChoices', seed: 0, input: {}, expected: broken } as const;
    const cases = [...golden.filter((one) => one.operation !== 'statblockChoices'), testCase];
    const host = createFakeHost();
    host.load(bundle);

    const failures = verifyPluginContract(bundle, cases, (_, one) =>
      one.name === 'broken' ? broken : host.call('mausritter', one.operation, one.input, one),
    );

    expect(failures).toEqual([
      'mausritter / broken: two choices have the id "knack". Give every choice an id of its own.',
      'mausritter / broken: the choice "knack" has two options "oak". Give every option an id of its own.',
      'mausritter / broken: the choice "knack" asks for 3 of 2 options, so it stays open forever. Lower count or add options.',
    ]);
  });

  it('notices a hook without a test', () => {
    const plugin = plugins.find(({ bundle }) => bundle.manifest.id === 'dnd-2024')!;
    const golden = plugin.golden.filter((testCase) => testCase.operation !== 'difficulty');

    expect(untestedHooks({ ...plugin, golden, snapshots: [] })).toEqual(['migrate', 'difficulty']);
  });
});
