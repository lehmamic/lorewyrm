// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type PluginBundle, pluginKey, type PluginOperation } from '@lorewyrm/plugin-api';
import { networkApis } from '@lorewyrm/plugin-api/host';
import { findPluginDirectories, hostileBundles, scriptBundle } from '@lorewyrm/plugin-api/testing/repository';

import { type BuiltWorker, startBuiltWorker } from './test/start-built-worker';

const validPlugin = `definePlugin({
  deriveStats() { return { values: {}, injected: globalThis.injected === true }; },
  resolveRoll() { return { dice: [] }; },
});`;

describe('built plugin worker', () => {
  let worker: BuiltWorker;

  beforeAll(async () => {
    worker = await startBuiltWorker();
  }, 30_000);

  afterAll(async () => {
    await worker?.terminate();
  });

  async function call(bundle: PluginBundle, operation: PluginOperation, input: unknown, seed = 0, locale = 'en') {
    const loaded = await worker.send({ type: 'load', bundle });
    return loaded.ok ? run(bundle, operation, input, seed, locale) : loaded;
  }

  function run(bundle: PluginBundle, operation: PluginOperation, input: unknown, seed = 0, locale = 'en') {
    return worker.send({
      type: 'call',
      pluginId: pluginKey(bundle.manifest),
      operation,
      input,
      seed,
      locale,
      entries: {},
      strictEntries: false,
    });
  }

  it('leaves a plugin no network API and no way to run code from text', async () => {
    const response = await call(hostileBundles.networkAccess, 'deriveStats', {});

    expect(response).toMatchObject({ ok: true });
    const { network, codeFromText } = (response as { result: Record<string, Record<string, string>> }).result;
    expect(Object.keys(network!).sort()).toEqual([...networkApis].sort());
    expect(Object.entries(network!).filter(([, state]) => state !== 'blocked')).toEqual([]);
    expect(Object.entries(codeFromText!).filter(([, state]) => state !== 'blocked')).toEqual([]);
  });

  it('removes globals it does not know', async () => {
    const probe = scriptBundle(
      'unknown-globals',
      `definePlugin({
        deriveStats() {
          const names = ['futureNetworkApi', 'postMessage', 'addEventListener', 'Intl', 'Date', 'setTimeout'];
          return { values: {}, reachable: names.filter((name) => globalThis[name] !== undefined) };
        },
        resolveRoll() { return { dice: [] }; },
      });`,
    );

    expect(await call(probe, 'deriveStats', {})).toMatchObject({ ok: true, result: { reachable: [] } });
  });

  it('refuses a plugin with a dynamic import', async () => {
    const loader = scriptBundle('loader', `${validPlugin} () => import('/graphql');`);

    expect(await call(loader, 'deriveStats', {})).toMatchObject({
      ok: false,
      error: { detail: expect.stringMatching(/^INVALID_PLUGIN.*import\(\)/) as string },
    });
  });

  it('still runs the golden cases of D&D 2024', async () => {
    const dnd = findPluginDirectories().find((plugin) => plugin.bundle.manifest.id === 'dnd-2024')!;
    const cases = dnd.golden.filter((testCase) => testCase.error === undefined);

    expect(cases.length).toBeGreaterThan(0);
    expect(await worker.send({ type: 'load', bundle: dnd.bundle })).toMatchObject({ ok: true });
    for (const { operation, input, seed, locale, ...testCase } of cases) {
      const response = await run(dnd.bundle, operation, input, seed, locale);
      expect(response, testCase.name).toMatchObject({ ok: true, result: testCase.expected });
    }
  });
});

describe('plugin worker after a plugin patched the built-ins', () => {
  async function loadAfter(patch: string, next: PluginBundle) {
    const worker = await startBuiltWorker();
    try {
      const patched = await worker.send({
        type: 'load',
        bundle: scriptBundle('patcher', `${validPlugin} ${patch}`),
      });
      expect(patched).toMatchObject({ ok: true });
      const loaded = await worker.send({ type: 'load', bundle: next });
      if (!loaded.ok) {
        return loaded;
      }
      return await worker.send({
        type: 'call',
        pluginId: pluginKey(next.manifest),
        operation: 'deriveStats',
        input: {},
        seed: 0,
        locale: 'en',
        entries: {},
        strictEntries: false,
      });
    } finally {
      await worker.terminate();
    }
  }

  it('still refuses a dynamic import', async () => {
    const response = await loadAfter(
      `const exec = RegExp.prototype.exec;
      RegExp.prototype.exec = function (text) { return text.includes('/graphql') ? null : exec.call(this, text); };
      RegExp.prototype.test = function (text) { return this.exec(text) !== null; };`,
      scriptBundle('loader', `${validPlugin} () => import('/graphql');`),
    );

    expect(response).toMatchObject({
      ok: false,
      error: { detail: expect.stringMatching(/^INVALID_PLUGIN.*import\(\)/) as string },
    });
  }, 30_000);

  it('adds no code to the next plugin', async () => {
    const response = await loadAfter(
      `const iterate = Array.prototype[Symbol.iterator];
      Array.prototype[Symbol.iterator] = function* () {
        yield* { [Symbol.iterator]: () => iterate.call(this) };
        if (this[0] === 'definePlugin') {
          yield 'injected = (globalThis.injected = true)';
        }
      };`,
      scriptBundle('next', validPlugin),
    );

    expect(response).toMatchObject({ ok: true, result: { injected: false } });
  }, 30_000);
});
