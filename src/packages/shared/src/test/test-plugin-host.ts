import { join } from 'node:path';

import {
  type Entry,
  type PluginBundle,
  pluginKey,
  type PluginOperation,
  type StepOptions,
  type StepRequest,
} from '@lorewyrm/plugin-api';
import { createFakeHost, readPluginDirectory } from '@lorewyrm/plugin-api/testing';
import { repositoryRoot } from '@lorewyrm/plugin-api/testing/repository';

import { migrateChoices } from '../rule-engine/migrate-choices';
import { askWithOfferedEntries } from '../rule-engine/offered-entries';
import type { PackValues } from '../rule-engine/pack-values';
import { PluginError } from '../rule-engine/plugin-error';
import { PluginErrorKind } from '../rule-engine/plugin-error-kind';
import type { PluginCallOptions, PluginHost } from '../rule-engine/plugin-host';

const directories = {
  'dnd-2024': 'src/systems/dnd-2024',
  mausritter: 'src/packages/plugin-api/fixtures/plugins/mausritter',
  'reed-ferry': 'src/packages/plugin-api/fixtures/plugins/reed-ferry',
  'charm-loom': 'src/packages/plugin-api/fixtures/plugins/charm-loom',
  'cinder-watch': 'src/packages/plugin-api/fixtures/plugins/cinder-watch',
  'lantern-guild': 'src/packages/plugin-api/fixtures/plugins/lantern-guild',
  tidewardens: 'src/packages/plugin-api/fixtures/plugins/tidewardens',
  'shadowrun-6': 'src/packages/plugin-api/fixtures/plugins/shadowrun-6',
  'salt-ledger': 'src/packages/plugin-api/fixtures/plugins/salt-ledger',
  'drift-caravan': 'src/packages/plugin-api/fixtures/plugins/drift-caravan',
  'ember-choir': 'src/packages/plugin-api/fixtures/plugins/ember-choir',
  'rope-warden': 'src/packages/plugin-api/fixtures/plugins/rope-warden',
  'kite-yard': 'src/packages/plugin-api/fixtures/plugins/kite-yard',
  'knot-loft': 'src/packages/plugin-api/fixtures/plugins/knot-loft',
  'moss-courier': 'src/packages/plugin-api/fixtures/plugins/moss-courier',
  'twin-trades': 'src/packages/plugin-api/fixtures/plugins/twin-trades',
};

type TestPluginId = keyof typeof directories;

function readTestPlugin(id: TestPluginId) {
  return readPluginDirectory(join(repositoryRoot, directories[id]));
}

export function testBundle(id: TestPluginId): PluginBundle {
  return readTestPlugin(id).bundle;
}

export function testEntries(id: TestPluginId): Entry[] {
  const { bundle, compendium } = readTestPlugin(id);
  return [...bundle.pack.entries, ...compendium];
}

export function testBundleWithPackEntries(id: TestPluginId): PluginBundle {
  const bundle = testBundle(id);
  return { ...bundle, pack: { ...bundle.pack, entries: testEntries(id) } };
}

function isTestPlugin(id: string): id is TestPluginId {
  return Object.hasOwn(directories, id);
}

function withCompendium(bundle: PluginBundle): PluginBundle {
  const { id } = bundle.manifest;
  if (!isTestPlugin(id)) {
    return bundle;
  }
  const own = new Set(bundle.pack.entries.map((entry) => entry.id));
  const added = readTestPlugin(id).compendium.filter((entry) => !own.has(entry.id));
  return { ...bundle, pack: { ...bundle.pack, entries: [...bundle.pack.entries, ...added] } };
}

export function rulePluginFixture(bundle: PluginBundle, packValues: PackValues = {}) {
  const { manifest, pack, script } = bundle;

  return {
    __typename: 'RulePlugin',
    id: pluginKey(manifest),
    systemId: manifest.id,
    version: manifest.version,
    manifest: JSON.stringify(manifest),
    script,
    pack: JSON.stringify(pack),
    theme: pack.theme ? JSON.stringify(pack.theme) : null,
    packValues: JSON.stringify(packValues),
    replacedEntries: [],
  };
}

export function createTestPluginHost(
  bundlesOrOverrides: PluginBundle[] | Partial<PluginHost> = [],
  moreOverrides: Partial<PluginHost> = {},
): PluginHost {
  const bundles = Array.isArray(bundlesOrOverrides) ? bundlesOrOverrides : [];
  const overrides = Array.isArray(bundlesOrOverrides) ? moreOverrides : bundlesOrOverrides;
  const host = createFakeHost();
  const loaded = new Map<string, PluginBundle>();
  const load = (bundle: PluginBundle) => {
    const complete = withCompendium(bundle);
    loaded.set(bundle.manifest.id, complete);
    host.load(complete);
  };
  bundles.forEach(load);
  const call = async <T>(
    pluginId: string,
    operation: PluginOperation,
    input: unknown,
    { entries, ...options }: PluginCallOptions & { seed?: number } = {},
  ): Promise<T> => {
    await Promise.resolve();
    const found = new Map<string, Entry | null>();
    for (;;) {
      const missing = new Set<string>();
      const findEntry = (id: string) => {
        if (!found.has(id)) {
          missing.add(id);
        }
        return found.get(id) ?? null;
      };
      let result: T | undefined;
      let failure: unknown;
      try {
        result = host.call(
          pluginId.split('@')[0]!,
          operation,
          input,
          entries ? { ...options, findEntry } : options,
        ) as T;
      } catch (error) {
        failure = error;
      }
      if (!entries || missing.size === 0) {
        if (failure !== undefined) {
          const plugin = loaded.get(pluginId.split('@')[0]!)?.manifest;
          throw new PluginError(PluginErrorKind.ScriptError, pluginId, operation, String(failure), [], plugin);
        }
        return result as T;
      }
      const resolved = await entries.resolve([...missing]).catch((error: unknown) => {
        throw new PluginError(PluginErrorKind.MissingEntry, pluginId, operation, String(error), [...missing]);
      });
      missing.forEach((id) => found.set(id, resolved[id] ?? null));
    }
  };

  const askStep = async (id: string, request: StepRequest, options?: PluginCallOptions) => {
    const bundle = loaded.get(id.split('@')[0]!);
    return (
      bundle &&
      askWithOfferedEntries(bundle, request, options?.entries, (asked) =>
        call<StepOptions>(id, 'options', asked, options),
      )
    );
  };

  return {
    load: (bundle) =>
      Array.isArray(bundlesOrOverrides) ? Promise.resolve().then(() => load(bundle)) : Promise.resolve(),
    deriveStats: (id, character, options) => call(id, 'deriveStats', character, options),
    resolveRoll: (id, request, seed, options) => call(id, 'resolveRoll', request, { ...options, seed }),
    validateChoices: (id, draft, options) => call(id, 'validateChoices', draft, options),
    describeRolls: (id, request, options) => call(id, 'describeRolls', request, options),
    difficulty: (id, request, options) => call(id, 'difficulty', request, options),
    options: async (id, request, options) =>
      (await askStep(id, request, options))?.options ?? call(id, 'options', request, options),
    validateStep: async (id, request, options) =>
      call(id, 'validateStep', (await askStep(id, request, options))?.request ?? request, options),
    readStatblock: (id, request, options) => call(id, 'readStatblock', request, options),
    statblockChoices: (id, request, options) => call(id, 'statblockChoices', request, options),
    describeStatblock: (id, request, options) => call(id, 'describeStatblock', request, options),
    describeOptions: (id, request, options) => call(id, 'describeOptions', request, options),
    crafting: (id, request, options) => call(id, 'crafting', request, options),
    holding: (id, request, options) => call(id, 'holding', request, options),
    hazard: (id, request, options) => call(id, 'hazard', request, options),
    additionTerms: (id, request, options) => call(id, 'additionTerms', request, options),
    migrate: (id, request, options) => migrateChoices(request, (choices) => call(id, 'migrate', choices, options)),
    dispose: () => undefined,
    ...overrides,
  };
}
