import { describe, expect, it } from 'vitest';

import { bundledPlugins, createScriptHost, golden, hostScripts, type PluginBundle } from './index';

function hostWith(...bundles: PluginBundle[]) {
  const entries = Object.assign({}, ...bundles.map((bundle) => bundle.entries)) as Record<string, unknown>;
  const host = createScriptHost(hostScripts, (id) => (id in entries ? JSON.stringify(entries[id]) : null));
  for (const bundle of bundles) {
    host.register(bundle.manifest, bundle.source);
  }
  return host;
}

describe('plugin scripts', () => {
  const host = hostWith(bundledPlugins.dnd2024, bundledPlugins.v2Demo);

  it.each(golden.map((testCase) => [testCase.name, testCase] as const))('match the golden case %s', (_, testCase) => {
    const result = host.dispatch(testCase.plugin, testCase.operation, JSON.stringify(testCase.input), testCase.seed);

    expect(JSON.parse(result)).toEqual(testCase.expected);
  });

  it('give the same roll for the same seed', () => {
    const request = golden.find((testCase) => testCase.operation === 'resolveRoll')!;
    const roll = () => host.dispatch(request.plugin, 'resolveRoll', JSON.stringify(request.input), 4242);

    expect(roll()).toBe(roll());
  });

  it('refuse a plugin for an unknown host API major', () => {
    const future = { ...bundledPlugins.v2Demo, manifest: { ...bundledPlugins.v2Demo.manifest, api: '9.0' } };

    expect(() => hostWith(future)).toThrow(/UNSUPPORTED_API/);
  });

  it('hide Math.random and Date from plugins', () => {
    const probe: PluginBundle = {
      manifest: { id: 'probe', version: '0.0.0', api: '2.0' },
      source: `definePlugin({
        deriveStats() { return { dateType: typeof Date, random: (() => { try { return Math.random(); } catch (error) { return error.message; } })() }; },
        resolveRoll() { return null; },
      });`,
      entries: {},
    };

    const result = JSON.parse(hostWith(probe).dispatch('probe', 'deriveStats', '{}', 0)) as Record<string, unknown>;

    expect(result).toEqual({
      dateType: 'undefined',
      random: 'Math.random is not available in a plugin, use host.dice.',
    });
  });
});
