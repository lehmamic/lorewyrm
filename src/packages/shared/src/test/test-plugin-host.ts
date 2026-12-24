import { join } from 'node:path';

import { type Entry, type PluginBundle, pluginKey, type PluginOperation } from '@lorewyrm/plugin-api';
import { createFakeHost, readPluginDirectory } from '@lorewyrm/plugin-api/testing';
import { repositoryRoot } from '@lorewyrm/plugin-api/testing/repository';

import { PluginError } from '../rule-engine/plugin-error';
import { PluginErrorKind } from '../rule-engine/plugin-error-kind';
import type { PluginCallOptions, PluginHost } from '../rule-engine/plugin-host';

const directories = {
  'dnd-2024': 'src/systems/dnd-2024',
  mausritter: 'src/packages/plugin-api/fixtures/plugins/mausritter',
  'shadowrun-6': 'src/packages/plugin-api/fixtures/plugins/shadowrun-6',
};

export function testBundle(id: keyof typeof directories): PluginBundle {
  return readPluginDirectory(join(repositoryRoot, directories[id])).bundle;
}

export function rulePluginFixture(bundle: PluginBundle) {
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
  bundles.forEach((bundle) => host.load(bundle));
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
          throw failure;
        }
        return result as T;
      }
      const resolved = await entries.resolve([...missing]).catch((error: unknown) => {
        throw new PluginError(PluginErrorKind.MissingEntry, pluginId, operation, String(error), [...missing]);
      });
      missing.forEach((id) => found.set(id, resolved[id] ?? null));
    }
  };

  return {
    load: (bundle) =>
      Array.isArray(bundlesOrOverrides) ? Promise.resolve().then(() => host.load(bundle)) : Promise.resolve(),
    deriveStats: (id, character, options) => call(id, 'deriveStats', character, options),
    resolveRoll: (id, request, seed, options) => call(id, 'resolveRoll', request, { ...options, seed }),
    validateChoices: (id, draft, options) => call(id, 'validateChoices', draft, options),
    describeRolls: (id, request, options) => call(id, 'describeRolls', request, options),
    difficulty: (id, request, options) => call(id, 'difficulty', request, options),
    options: (id, request, options) => call(id, 'options', request, options),
    validateStep: (id, request, options) => call(id, 'validateStep', request, options),
    readStatblock: (id, request, options) => call(id, 'readStatblock', request, options),
    describeStatblock: (id, request, options) => call(id, 'describeStatblock', request, options),
    describeOptions: (id, request, options) => call(id, 'describeOptions', request, options),
    dispose: () => undefined,
    ...overrides,
  };
}
