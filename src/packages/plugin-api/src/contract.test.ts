import { describe, expect, it } from 'vitest';

import { createFakeHost, verifyPluginContract, verifyPluginMigrations } from './testing/index.ts';
import { findPluginDirectories, testShims } from './testing/repository.ts';
import type { DerivedStats } from './v1/schema-types.ts';

const plugins = findPluginDirectories();

function hooksWithoutGoldenCase({ bundle, golden }: (typeof plugins)[number]): string[] {
  let hooks: string[] = [];
  const definePlugin = (plugin: object) => {
    hooks = Object.keys(plugin);
  };
  new Function('definePlugin', bundle.script)(definePlugin);
  const covered = new Set<string>(golden.map((testCase) => testCase.operation));
  return hooks.filter((hook) => !covered.has(hook));
}

describe('plugin contract on the script host', () => {
  it('finds our own plugins and the fixtures', () => {
    expect(plugins.map((plugin) => plugin.bundle.manifest.id).sort()).toEqual(
      expect.arrayContaining([
        'cinder-watch',
        'daggerheart',
        'dnd-2024',
        'ember-choir',
        'mausritter',
        'migrating',
        'reed-ferry',
        'salt-ledger',
        'shadowrun-6',
        'tidewardens',
        'v2-demo',
      ]),
    );
  });

  it('has golden cases of dnd-2024', () => {
    expect(plugins.find(({ bundle }) => bundle.manifest.id === 'dnd-2024')?.golden.length).toBeGreaterThan(0);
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
  )('has a golden case for every hook of %s', (_, plugin) => {
    expect(hooksWithoutGoldenCase(plugin), 'Add a case for these hooks to golden.json').toEqual([]);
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

  it('notices a hook without a golden case', () => {
    const plugin = plugins.find(({ bundle }) => bundle.manifest.id === 'dnd-2024')!;
    const golden = plugin.golden.filter((testCase) => testCase.operation !== 'difficulty');

    expect(hooksWithoutGoldenCase({ ...plugin, golden })).toEqual(['difficulty']);
  });
});
