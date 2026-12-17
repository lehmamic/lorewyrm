import { describe, expect, it } from 'vitest';

import { bundledPlugins, golden, hostilePlugins, hostScripts } from '@dm-tool/system-api';

import { PluginError } from '../plugin-error';
import { PluginErrorKind } from '../plugin-error-kind';
import { createPluginRuntime } from './plugin-runtime';

function runtimeWithPlugins() {
  const runtime = createPluginRuntime(hostScripts);
  runtime.load(bundledPlugins.dnd2024);
  runtime.load(bundledPlugins.v2Demo);
  return runtime;
}

function failureOf(action: () => unknown): PluginError {
  try {
    action();
  } catch (error) {
    if (error instanceof PluginError) {
      return error;
    }
    throw error;
  }
  throw new Error('expected a PluginError');
}

describe('createPluginRuntime', () => {
  const runtime = runtimeWithPlugins();

  it.each(golden.map((testCase) => [testCase.name, testCase] as const))('matches the golden case %s', (_, testCase) => {
    expect(runtime.call(testCase.plugin, testCase.operation, testCase.input, testCase.seed)).toEqual(testCase.expected);
  });

  it('runs a v1 and a v2 plugin side by side with the same result model', () => {
    const v1 = golden.find((testCase) => testCase.plugin === 'dnd-2024' && testCase.operation === 'resolveRoll')!;
    const v2 = golden.find((testCase) => testCase.plugin === 'v2-demo' && testCase.operation === 'resolveRoll')!;

    expect(Object.keys(runtime.call(v1.plugin, 'resolveRoll', v1.input, v1.seed) as object).sort()).toEqual(
      Object.keys(runtime.call(v2.plugin, 'resolveRoll', v2.input, v2.seed) as object).sort(),
    );
  });

  it('maps deep recursion to a recursion limit error', () => {
    runtime.load(hostilePlugins.deepRecursion);

    const error = failureOf(() => runtime.call('hostile-deep-recursion', 'deriveStats', {}, 0));

    expect(error.kind).toBe(PluginErrorKind.RecursionLimit);
    expect(error.message).toContain('hostile-deep-recursion');
  });

  it('maps a runaway allocation to a memory limit error', () => {
    runtime.load(hostilePlugins.memoryBomb);

    const error = failureOf(() => runtime.call('hostile-memory-bomb', 'deriveStats', {}, 0));

    expect(error.kind).toBe(PluginErrorKind.MemoryLimit);
  });

  it('reports an unknown plugin and an unsupported API', () => {
    const future = {
      ...bundledPlugins.v2Demo,
      manifest: { ...bundledPlugins.v2Demo.manifest, id: 'future', api: '3.0' },
    };

    expect(failureOf(() => runtime.call('missing', 'deriveStats', {}, 0)).kind).toBe(PluginErrorKind.UnknownPlugin);
    expect(failureOf(() => runtime.load(future)).kind).toBe(PluginErrorKind.UnsupportedApi);
  });

  it('reports an operation without result and a non-numeric API as typed errors', () => {
    const silent = {
      manifest: { id: 'silent', version: '0.0.0', api: '2.0' },
      source: 'definePlugin({ deriveStats() {}, resolveRoll() {} });',
      entries: {},
    };
    const beta = { ...silent, manifest: { ...silent.manifest, id: 'beta', api: 'beta' } };
    runtime.load(silent);

    const error = failureOf(() => runtime.call('silent', 'deriveStats', {}, 0));

    expect(error.kind).toBe(PluginErrorKind.ScriptError);
    expect(error.detail).toBe('Plugin silent returned no result from deriveStats.');
    expect(failureOf(() => runtime.load(beta)).kind).toBe(PluginErrorKind.UnsupportedApi);
  });

  it('gives every plugin only its own entries', () => {
    const plugin = (id: string, name: string) => ({
      manifest: { id, version: '0.0.0', api: '2.0' },
      source: "definePlugin({ deriveStats() { return host.entries.get('shared'); }, resolveRoll() { return {}; } });",
      entries: { shared: { name } },
    });
    runtime.load(plugin('first', 'from first'));
    runtime.load(plugin('second', 'from second'));

    expect(runtime.call('first', 'deriveStats', {}, 0)).toEqual({ name: 'from first' });
    expect(runtime.call('second', 'deriveStats', {}, 0)).toEqual({ name: 'from second' });
  });

  it('reports a script error of the plugin', () => {
    const error = failureOf(() => runtime.call('dnd-2024', 'deriveStats', { classId: 'nope' }, 0));

    expect(error.kind).toBe(PluginErrorKind.ScriptError);
    expect(error.detail).toBe('Unknown entry nope');
  });
});
