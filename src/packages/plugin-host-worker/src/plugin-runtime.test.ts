import { describe, expect, it } from 'vitest';

import { type PluginBundle, pluginKey } from '@lorewyrm/plugin-api';
import { hostileBundles, scriptBundle } from '@lorewyrm/plugin-api/testing/repository';
import { PluginError, PluginErrorKind } from '@lorewyrm/shared/rule-engine';

import { callOf, createTestRuntime } from './test/test-runtime';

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

const keyOf = (bundle: PluginBundle) => pluginKey(bundle.manifest);

const entryReader = scriptBundle(
  'reader',
  `definePlugin({
    deriveStats(character, host) {
      const values = {};
      for (const id of character.entries.map((entry) => entry.id)) {
        const entry = host.entries.get(id);
        values[id.split(':')[2]] = entry ? entry.data.n : 0;
      }
      return { values };
    },
    resolveRoll() { return null; },
  });`,
);

describe('createPluginRuntime', () => {
  it('maps deep recursion to a recursion limit error', () => {
    const runtime = createTestRuntime();
    runtime.load(hostileBundles.deepRecursion);

    const error = failureOf(() => runtime.call(callOf(keyOf(hostileBundles.deepRecursion), 'deriveStats', {})));

    expect(error.kind).toBe(PluginErrorKind.RecursionLimit);
    expect(error.message).toContain('hostile-deep-recursion');
  });

  it('maps a runaway allocation to a memory limit error', () => {
    const runtime = createTestRuntime();
    runtime.load(hostileBundles.memoryBomb);

    expect(failureOf(() => runtime.call(callOf(keyOf(hostileBundles.memoryBomb), 'deriveStats', {}))).kind).toBe(
      PluginErrorKind.MemoryLimit,
    );
  });

  it('reports an unknown plugin and an unsupported API', () => {
    const runtime = createTestRuntime();

    expect(failureOf(() => runtime.call(callOf('missing', 'deriveStats', {}))).kind).toBe(
      PluginErrorKind.UnknownPlugin,
    );
    expect(failureOf(() => runtime.load(scriptBundle('future', 'definePlugin({});', '3.0'))).kind).toBe(
      PluginErrorKind.UnsupportedApi,
    );
  });

  it('reports a float in a result as a script error with its path', () => {
    const runtime = createTestRuntime();
    const floaty = scriptBundle(
      'floaty',
      'definePlugin({ deriveStats() { return { values: { a: 0.1 + 0.2 } }; }, resolveRoll() {} });',
    );
    runtime.load(floaty);

    const error = failureOf(() => runtime.call(callOf(keyOf(floaty), 'deriveStats', {})));

    expect(error.kind).toBe(PluginErrorKind.ScriptError);
    expect(error.detail).toMatch(/^NON_INTEGER_RESULT: deriveStats\.values\.a/);
  });

  it('gives every plugin only its own pack entries', () => {
    const runtime = createTestRuntime();
    const withEntry = (id: string, n: number) => ({
      ...scriptBundle(id, entryReader.script),
      pack: { entries: [{ id: 'x:item:shared', type: 'item', name: { en: 'Shared' }, data: { n } }] },
    });
    const first = withEntry('first', 1);
    const second = withEntry('second', 2);
    runtime.load(first);
    runtime.load(second);
    const input = { entries: [{ id: 'x:item:shared' }] };

    expect(runtime.call(callOf(keyOf(first), 'deriveStats', input))).toEqual({ values: { shared: 1 } });
    expect(runtime.call(callOf(keyOf(second), 'deriveStats', input))).toEqual({ values: { shared: 2 } });
  });

  it('keeps two versions of the same system side by side', () => {
    const runtime = createTestRuntime();
    const version = (value: string, n: number): PluginBundle => {
      const bundle = scriptBundle(
        'demo',
        `definePlugin({ deriveStats() { return { values: { n: ${n} } }; }, resolveRoll() {} });`,
      );
      return { ...bundle, manifest: { ...bundle.manifest, version: value } };
    };
    const older = version('1.2.0', 1);
    const newer = version('2.0.0', 2);
    runtime.load(older);
    runtime.load(newer);

    expect(runtime.call(callOf(keyOf(older), 'deriveStats', {}))).toEqual({ values: { n: 1 } });
    expect(runtime.call(callOf(keyOf(newer), 'deriveStats', {}))).toEqual({ values: { n: 2 } });
    expect(failureOf(() => runtime.call(callOf('demo', 'deriveStats', {}))).kind).toBe(PluginErrorKind.UnknownPlugin);
  });

  it('lists all unknown entries of a call in strict mode and uses the entries sent with the call', () => {
    const runtime = createTestRuntime();
    runtime.load(entryReader);
    const input = { entries: [{ id: 'x:item:a' }, { id: 'x:item:b' }, { id: 'x:item:c' }] };

    const error = failureOf(() =>
      runtime.call({ ...callOf(keyOf(entryReader), 'deriveStats', input), strictEntries: true }),
    );
    const result = runtime.call({
      ...callOf(keyOf(entryReader), 'deriveStats', input),
      strictEntries: true,
      entries: {
        'x:item:a': { id: 'x:item:a', type: 'item', name: { en: 'A' }, data: { n: 5 } },
        'x:item:b': null,
        'x:item:c': null,
      },
    });

    expect(error.kind).toBe(PluginErrorKind.MissingEntry);
    expect(error.missingEntries).toEqual(['x:item:a', 'x:item:b', 'x:item:c']);
    expect(result).toEqual({ values: { a: 5, b: 0, c: 0 } });
    expect(runtime.call(callOf(keyOf(entryReader), 'deriveStats', input))).toEqual({ values: { a: 0, b: 0, c: 0 } });
  });

  it('prefers the entries sent with the call over the pack and asks for pack entries in strict mode', () => {
    const runtime = createTestRuntime();
    const item = (n: number) => ({ id: 'x:item:a', type: 'item', name: { en: 'A' }, data: { n } });
    runtime.load({ ...entryReader, pack: { entries: [item(1)] } });
    const call = {
      ...callOf(keyOf(entryReader), 'deriveStats', { entries: [{ id: 'x:item:a' }] }),
      strictEntries: true,
    };

    expect(failureOf(() => runtime.call(call)).missingEntries).toEqual(['x:item:a']);
    expect(runtime.call({ ...call, entries: { 'x:item:a': item(9) } })).toEqual({ values: { a: 9 } });
    expect(runtime.call({ ...call, entries: { 'x:item:a': null } })).toEqual({ values: { a: 0 } });
    expect(runtime.call({ ...call, strictEntries: false })).toEqual({ values: { a: 1 } });
  });

  it('reports a script error of the plugin', () => {
    const runtime = createTestRuntime();
    const broken = scriptBundle(
      'broken',
      "definePlugin({ deriveStats() { throw new Error('Unknown entry nope'); }, resolveRoll() {} });",
    );
    runtime.load(broken);

    const error = failureOf(() => runtime.call(callOf(keyOf(broken), 'deriveStats', {})));

    expect(error.kind).toBe(PluginErrorKind.ScriptError);
    expect(error.detail).toBe('Unknown entry nope');
  });

  it('reports a missing entry thrown by the plugin like the server does', () => {
    const runtime = createTestRuntime();
    const strict = scriptBundle(
      'strict',
      "definePlugin({ deriveStats() { throw new Error('MISSING_ENTRY: x:item:a'); }, resolveRoll() {} });",
    );
    runtime.load(strict);

    const error = failureOf(() => runtime.call(callOf(keyOf(strict), 'deriveStats', {})));

    expect(error.kind).toBe(PluginErrorKind.MissingEntry);
    expect(error.detail).toBe('MISSING_ENTRY: x:item:a');
  });
});
