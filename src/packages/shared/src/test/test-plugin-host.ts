import { join } from 'node:path';

import { type PluginBundle, pluginKey, type PluginOperation } from '@dm-tool/system-api';
import { createFakeHost, readPluginDirectory, repositoryRoot } from '@dm-tool/system-api/testing';

import type { CreatePluginHost, PluginHost } from '../rule-engine/plugin-host';

const directories = {
  'dnd-2024': 'src/systems/dnd-2024',
  mausritter: 'src/packages/system-api/fixtures/plugins/mausritter',
  'shadowrun-6': 'src/packages/system-api/fixtures/plugins/shadowrun-6',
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
  };
}

export function createTestPluginHost(bundles: PluginBundle[] = [], overrides: Partial<PluginHost> = {}): PluginHost {
  const host = createFakeHost();
  bundles.forEach((bundle) => host.load(bundle));
  const call = <T>(pluginId: string, operation: PluginOperation, input: unknown, options = {}) =>
    Promise.resolve().then(() => host.call(pluginId.split('@')[0]!, operation, input, options) as T);

  return {
    load: (bundle) => Promise.resolve().then(() => host.load(bundle)),
    deriveStats: (id, character, options) => call(id, 'deriveStats', character, options),
    resolveRoll: (id, request, seed, options) => call(id, 'resolveRoll', request, { ...options, seed }),
    validateChoices: (id, draft, options) => call(id, 'validateChoices', draft, options),
    describeRolls: (id, request, options) => call(id, 'describeRolls', request, options),
    difficulty: (id, request, options) => call(id, 'difficulty', request, options),
    options: (id, request, options) => call(id, 'options', request, options),
    validateStep: (id, request, options) => call(id, 'validateStep', request, options),
    dispose: () => undefined,
    ...overrides,
  };
}

export const createDefaultTestPluginHost: CreatePluginHost = () => createTestPluginHost();
