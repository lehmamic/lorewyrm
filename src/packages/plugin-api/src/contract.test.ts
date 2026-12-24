import { describe, expect, it } from 'vitest';

import { createFakeHost, verifyPluginContract, verifyPluginMigrations } from './testing/index.ts';
import { findPluginDirectories, testShims } from './testing/repository.ts';

const plugins = findPluginDirectories();

describe('plugin contract on the script host', () => {
  it('finds our own plugins and the fixtures', () => {
    expect(plugins.map((plugin) => plugin.bundle.manifest.id).sort()).toEqual(
      expect.arrayContaining(['daggerheart', 'dnd-2024', 'mausritter', 'migrating', 'shadowrun-6', 'v2-demo']),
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
});
