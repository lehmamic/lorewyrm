import { describe, expect, it, vi } from 'vitest';

import {
  type DifficultyRequest,
  type OptionDescriptionRequest,
  type PluginBundle,
  pluginKey,
  type RollDescriptionRequest,
  type RollRequest,
} from '@lorewyrm/plugin-api';
import { findPluginDirectories, hostileBundles, scriptBundle } from '@lorewyrm/plugin-api/testing/repository';
import {
  type CharacterDraft,
  type Entry,
  PluginError,
  PluginErrorKind,
  type RuleEntrySource,
} from '@lorewyrm/shared/rule-engine';

import { createWorkerPluginHost, type PluginWorker, type WorkerPluginHostOptions } from './create-worker-plugin-host';
import { toPluginError } from './plugin-runtime';
import { createTestRuntime } from './test/test-runtime';
import type { WorkerMessage, WorkerRequest, WorkerResponse } from './worker-protocol';

const dnd = findPluginDirectories().find((plugin) => plugin.bundle.manifest.id === 'dnd-2024')!;
const dndBundle = dnd.bundle;
const keyOf = (bundle: PluginBundle) => pluginKey(bundle.manifest);
const dndKey = keyOf(dndBundle);
const derive = dnd.golden.find(
  (testCase) =>
    testCase.operation === 'deriveStats' &&
    !testCase.locale &&
    (testCase.input as CharacterDraft).entries.some(({ id }) => id === 'dnd-2024:class:fighter'),
)!;
const deriveInput = derive.input as CharacterDraft;
const roll = dnd.golden.find((testCase) => testCase.operation === 'resolveRoll')!;
const described = dnd.golden.find((testCase) => testCase.operation === 'describeRolls' && testCase.locale === 'de')!;
const rated = dnd.golden.find((testCase) => testCase.operation === 'difficulty' && testCase.expected)!;
const offered = dnd.golden.find((testCase) => testCase.operation === 'describeOptions' && !testCase.locale)!;
const invalid = dnd.golden.find(
  (testCase) => testCase.operation === 'validateChoices' && (testCase.expected as unknown[]).length > 0,
)!;

const slowPlugin = scriptBundle(
  'slow',
  'definePlugin({ deriveStats() { return { values: { slow: 1 } }; }, resolveRoll() { return { dice: [] }; } });',
);

const futurePlugin = scriptBundle('future', slowPlugin.script, '9.0');

const localePlugin = scriptBundle(
  'locale',
  "definePlugin({ deriveStats(_, host) { return { values: { german: host.locale === 'de' ? 1 : 0 } }; }, resolveRoll() { return { dice: [] }; } });",
);

const lookupPlugin = scriptBundle(
  'lookup',
  `definePlugin({
    deriveStats(character, host) {
      let total = 0;
      for (const owned of character.entries) {
        const entry = host.entries.get(owned.id);
        total += entry ? entry.data.n : 0;
        const next = entry && entry.data.next ? host.entries.get(entry.data.next) : null;
        total += next ? next.data.n : 0;
      }
      return { values: { total } };
    },
    resolveRoll() { return { dice: [] }; },
  });`,
);

const migratingPlugin = scriptBundle(
  'migrating',
  `definePlugin({
    deriveStats() { return { values: {} }; },
    migrate(character, fromVersion) {
      return { ...character, choices: { from: [fromVersion, String(character.additions)] }, additions: [{ id: 'x:item:b' }] };
    },
    resolveRoll() { return { dice: [] }; },
  });`,
);

function offeringPlugin(id: string, offeredEntries: boolean, picks = 1): PluginBundle {
  const { manifest, ...bundle } = scriptBundle(
    id,
    `definePlugin({
      deriveStats() { return { values: {} }; },
      resolveRoll() { return { dice: [] }; },
      options({ offered }, host) {
        if (!offered) return {};
        new Set(Object.values(offered).flat()).forEach((id) => host.entries.get(id));
        return { states: Object.fromEntries(Object.entries(offered).map(([key, ids]) => [key, { limits: [{ options: ids, max: 0 }] }])) };
      },
      validateStep({ offered }) {
        return offered ? [{ code: 'offered', message: offered['create#loot'].join() }] : [];
      },
    });`,
  );
  const choices = Array.from({ length: picks }, (_, index) => ({
    id: index === 0 ? 'loot' : `loot-${index}`,
    type: 'pick' as const,
    count: 1,
    from: { types: ['item'] },
  }));
  const step = { id: 'loot', kind: 'choices' as const, label: { en: 'Loot' }, choices };
  return {
    ...bundle,
    manifest: { ...manifest, ...(offeredEntries && { offeredEntries }) },
    pack: { entries: [], workflows: [{ id: 'create', kind: 'create', label: { en: 'Create' }, steps: [step] }] },
  };
}

const numbered: Record<string, Entry> = {
  'x:item:a': { id: 'x:item:a', type: 'item', name: { en: 'A' }, data: { n: 2, next: 'x:item:b' } },
  'x:item:b': { id: 'x:item:b', type: 'item', name: { en: 'B' }, data: { n: 3 } },
};

const noInput: CharacterDraft = { systemId: 'x', values: {}, choices: {}, entries: [] };

function loadsOf(worker: FakeWorker) {
  return worker.requests.flatMap((request) => (request.type === 'load' ? [request.bundle.manifest.id] : []));
}

async function withFakeTimers(test: () => Promise<void>) {
  vi.useFakeTimers();
  try {
    await test();
  } finally {
    vi.useRealTimers();
  }
}

type FakeOptions = { delays?: Record<string, number>; readyDelay?: number; crashOnStart?: boolean };

class FakeWorker implements PluginWorker {
  readonly requests: WorkerRequest[] = [];
  private readonly delays: Record<string, number>;

  constructor(options: FakeOptions) {
    this.delays = options.delays ?? {};
    const start = () => (options.crashOnStart ? this.crash() : this.emit({ type: 'ready' }));
    if (options.readyDelay === undefined) {
      queueMicrotask(start);
    } else {
      setTimeout(start, options.readyDelay);
    }
  }

  terminated = false;
  private readonly runtime = createTestRuntime();
  private readonly listeners: ((event: Event) => void)[] = [];
  private readonly errorListeners: ((event: Event) => void)[] = [];

  postMessage(request: WorkerRequest) {
    this.requests.push(request);
    if (request.type === 'call' && request.pluginId === keyOf(hostileBundles.infiniteLoop)) {
      return;
    }
    const delay = request.type === 'call' ? this.delays[request.pluginId] : undefined;
    if (delay === undefined) {
      queueMicrotask(() => this.reply(request));
    } else {
      setTimeout(() => this.reply(request), delay);
    }
  }

  terminate() {
    this.terminated = true;
  }

  addEventListener(type: 'message' | 'error', listener: (event: Event) => void) {
    (type === 'message' ? this.listeners : this.errorListeners).push(listener);
  }

  private emit(message: WorkerMessage) {
    for (const listener of this.listeners) {
      listener(new MessageEvent('message', { data: message }));
    }
  }

  private crash() {
    for (const listener of this.errorListeners) {
      listener(new ErrorEvent('error', { message: 'boot failed', cancelable: true }));
    }
  }

  private reply(request: WorkerRequest) {
    let response: WorkerResponse;
    try {
      const result = request.type === 'load' ? this.runtime.load(request.bundle) : this.runtime.call(request);
      response = { id: request.id, ok: true, result };
    } catch (error) {
      const failure = toPluginError(error, 'unknown', 'unknown');
      response = {
        id: request.id,
        ok: false,
        error: {
          kind: failure.kind,
          pluginId: failure.pluginId,
          operation: failure.operation,
          detail: failure.detail,
          missingEntries: failure.missingEntries,
        },
      };
    }
    this.emit(response);
  }
}

function hostWithFakes(options: FakeOptions = {}, hostOptions: WorkerPluginHostOptions = {}) {
  const workers: FakeWorker[] = [];
  const host = createWorkerPluginHost({
    ...hostOptions,
    timeoutMs: 50,
    startTimeoutMs: 500,
    createWorker: () => {
      const worker = new FakeWorker(options);
      workers.push(worker);
      return worker;
    },
  });
  return { host, workers };
}

describe('createWorkerPluginHost', () => {
  it('creates no worker before the first use', () => {
    const { workers } = hostWithFakes();

    expect(workers).toHaveLength(0);
  });

  it('migrates the choices and keeps the additions as they were', async () => {
    const { host } = hostWithFakes();
    const character: CharacterDraft = { ...noInput, additions: [{ id: 'x:item:a' }] };
    await host.load(migratingPlugin);

    await expect(host.migrate(keyOf(migratingPlugin), { character, fromVersion: '0.1.0' })).resolves.toEqual({
      ...character,
      choices: { from: ['0.1.0', 'undefined'] },
    });
    await expect(host.migrate(keyOf(migratingPlugin), { character: noInput, fromVersion: '0.1.0' })).resolves.toEqual({
      ...noInput,
      choices: { from: ['0.1.0', 'undefined'] },
    });
  });

  it('answers deriveStats, resolveRoll and validateChoices through the worker', async () => {
    const { host } = hostWithFakes();

    await host.load(dndBundle);

    await expect(host.deriveStats(dndKey, deriveInput)).resolves.toEqual(derive.expected);
    await expect(host.resolveRoll(dndKey, roll.input as RollRequest, roll.seed)).resolves.toEqual(roll.expected);
    await expect(host.validateChoices(dndKey, invalid.input as CharacterDraft)).resolves.toEqual(invalid.expected);
  });

  it('answers describeOptions through the worker', async () => {
    const { host } = hostWithFakes();

    await host.load(dndBundle);

    await expect(host.describeOptions(dndKey, offered.input as OptionDescriptionRequest)).resolves.toEqual(
      offered.expected,
    );
  });

  it('answers describeRolls in the given locale and difficulty through the worker', async () => {
    const { host } = hostWithFakes();

    await host.load(dndBundle);

    await expect(
      host.describeRolls(dndKey, described.input as RollDescriptionRequest, { locale: 'de' }),
    ).resolves.toEqual(described.expected);
    await expect(host.difficulty(dndKey, rated.input as DifficultyRequest)).resolves.toEqual(rated.expected);
  });

  it('passes the locale to the plugin', async () => {
    const { host } = hostWithFakes();
    await host.load(localePlugin);

    await expect(host.deriveStats(keyOf(localePlugin), noInput, { locale: 'de' })).resolves.toEqual({
      values: { german: 1 },
    });
    await expect(host.deriveStats(keyOf(localePlugin), noInput)).resolves.toEqual({ values: { german: 0 } });
  });

  it('turns a worker failure into a typed PluginError', async () => {
    const { host } = hostWithFakes();
    await host.load(dndBundle);

    const failure = host.deriveStats(dndKey, { ...noInput, entries: [{ id: 'dnd-2024:class:nope' }] });

    await expect(failure).rejects.toBeInstanceOf(PluginError);
    await expect(failure).rejects.toMatchObject({
      kind: PluginErrorKind.ScriptError,
      pluginId: dndKey,
      plugin: { name: dndBundle.manifest.name, version: dndBundle.manifest.version },
    });
  });

  it('stops a hanging worker after the timeout and reloads the plugins in a new one', async () => {
    vi.useFakeTimers();
    try {
      const { host, workers } = hostWithFakes();
      await host.load(dndBundle);
      await host.load(hostileBundles.infiniteLoop);

      const hanging = host.deriveStats(keyOf(hostileBundles.infiniteLoop), noInput);
      const assertion = expect(hanging).rejects.toMatchObject({
        kind: PluginErrorKind.Timeout,
        pluginId: keyOf(hostileBundles.infiniteLoop),
        message: expect.stringContaining('50 ms') as string,
        plugin: { version: hostileBundles.infiniteLoop.manifest.version },
      });
      await vi.advanceTimersByTimeAsync(60);
      await assertion;

      expect(workers[0]!.terminated).toBe(true);

      await expect(host.deriveStats(dndKey, deriveInput)).resolves.toEqual(derive.expected);
      expect(workers).toHaveLength(2);
      expect(workers[1]!.requests.filter((request) => request.type === 'load')).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('starts the time limit of a request only when the worker gets it', () =>
    withFakeTimers(async () => {
      const { host } = hostWithFakes({ delays: { [keyOf(slowPlugin)]: 40 } });
      await host.load(slowPlugin);

      const first = host.deriveStats(keyOf(slowPlugin), noInput);
      const second = host.deriveStats(keyOf(slowPlugin), noInput);
      await vi.advanceTimersByTimeAsync(100);

      await expect(first).resolves.toEqual({ values: { slow: 1 } });
      await expect(second).resolves.toEqual({ values: { slow: 1 } });
    }));

  it('fails only the hanging request and loads a queued plugin on the new worker', () =>
    withFakeTimers(async () => {
      const { host, workers } = hostWithFakes();
      await host.load(hostileBundles.infiniteLoop);

      const hanging = host.deriveStats(keyOf(hostileBundles.infiniteLoop), noInput);
      const hangingAssertion = expect(hanging).rejects.toMatchObject({ kind: PluginErrorKind.Timeout });
      const load = host.load(dndBundle);
      await vi.advanceTimersByTimeAsync(60);

      await hangingAssertion;
      await expect(load).resolves.toBeUndefined();
      await expect(host.deriveStats(dndKey, deriveInput)).resolves.toEqual(derive.expected);
      expect(workers).toHaveLength(2);
    }));

  it('reloads the plugins before queued calls continue on the new worker', () =>
    withFakeTimers(async () => {
      const { host, workers } = hostWithFakes();
      await host.load(dndBundle);
      await host.load(hostileBundles.infiniteLoop);

      const hanging = host.deriveStats(keyOf(hostileBundles.infiniteLoop), noInput);
      const hangingAssertion = expect(hanging).rejects.toMatchObject({ kind: PluginErrorKind.Timeout });
      const queued = host.deriveStats(dndKey, deriveInput);
      await vi.advanceTimersByTimeAsync(60);

      await hangingAssertion;
      await expect(queued).resolves.toEqual(derive.expected);
      expect(workers[1]!.requests.map((request) => request.type)).toEqual(['load', 'load', 'call']);
    }));

  it('does not reload a plugin whose load failed', () =>
    withFakeTimers(async () => {
      const { host, workers } = hostWithFakes();
      await host.load(hostileBundles.infiniteLoop);
      await expect(host.load(futurePlugin)).rejects.toMatchObject({ kind: PluginErrorKind.UnsupportedApi });

      const hanging = host.deriveStats(keyOf(hostileBundles.infiniteLoop), noInput);
      const hangingAssertion = expect(hanging).rejects.toMatchObject({ kind: PluginErrorKind.Timeout });
      await vi.advanceTimersByTimeAsync(60);
      await hangingAssertion;
      await host.load(dndBundle);

      expect(loadsOf(workers[1]!)).toEqual(['hostile-infinite-loop', 'dnd-2024']);
    }));

  it('starts the time limit of the first request only after the worker is ready', () =>
    withFakeTimers(async () => {
      const { host, workers } = hostWithFakes({ readyDelay: 200 });

      const load = host.load(dndBundle);
      await vi.advanceTimersByTimeAsync(150);
      expect(workers[0]!.requests).toHaveLength(0);
      await vi.advanceTimersByTimeAsync(100);

      await expect(load).resolves.toBeUndefined();
      await expect(host.deriveStats(dndKey, deriveInput)).resolves.toEqual(derive.expected);
      expect(workers).toHaveLength(1);
    }));

  it('rejects the queued requests once when the worker fails to start', async () => {
    const { host, workers } = hostWithFakes({ crashOnStart: true });

    const load = host.load(dndBundle);
    const queued = host.deriveStats(dndKey, deriveInput);

    await expect(load).rejects.toMatchObject({
      kind: PluginErrorKind.ScriptError,
      message: expect.stringContaining('failed to start') as string,
    });
    await expect(queued).rejects.toMatchObject({ kind: PluginErrorKind.ScriptError, plugin: undefined });
    expect(workers).toHaveLength(1);
    expect(workers[0]!.terminated).toBe(true);
  });

  it('rejects the queued requests when the worker never reports ready', () =>
    withFakeTimers(async () => {
      const { host } = hostWithFakes({ readyDelay: 10_000 });

      const load = host.load(dndBundle);
      const assertion = expect(load).rejects.toMatchObject({ message: expect.stringContaining('500 ms') as string });
      await vi.advanceTimersByTimeAsync(600);

      await assertion;
    }));

  it('rejects the running and the queued requests on dispose', async () => {
    const { host } = hostWithFakes();
    await host.load(hostileBundles.infiniteLoop);

    const hanging = host.deriveStats(keyOf(hostileBundles.infiniteLoop), noInput);
    const queued = host.deriveStats(keyOf(hostileBundles.infiniteLoop), noInput);
    host.dispose();

    await expect(hanging).rejects.toMatchObject({ kind: PluginErrorKind.ScriptError });
    await expect(queued).rejects.toMatchObject({ kind: PluginErrorKind.ScriptError });
  });

  it('loads unknown entries from the source and retries the call', async () => {
    const asked: string[][] = [];
    const entries: RuleEntrySource = {
      resolve: (ids) => {
        asked.push([...ids]);
        return Promise.resolve(Object.fromEntries(ids.map((id) => [id, numbered[id] ?? null])));
      },
    };
    const { host, workers } = hostWithFakes();
    await host.load(lookupPlugin);
    const character = { ...noInput, entries: [{ id: 'x:item:a' }, { id: 'x:item:gone' }] };

    for (let call = 0; call < 2; call++) {
      await expect(host.deriveStats(keyOf(lookupPlugin), character, { entries })).resolves.toEqual({
        values: { total: 5 },
      });
    }

    expect(asked).toEqual([['x:item:a', 'x:item:gone'], ['x:item:b']]);
    expect(workers[0]!.requests.filter((request) => request.type === 'call')).toHaveLength(4);
  });

  it('gives the offered entries only to a plugin that asks for them', async () => {
    const search = vi.fn(() => Promise.resolve([{ entry: numbered['x:item:b']! }, { entry: numbered['x:item:a']! }]));
    const entries: RuleEntrySource = { resolve: () => Promise.resolve({}), search };
    const { host, workers } = hostWithFakes();
    const plain = offeringPlugin('plain', false);
    const asking = offeringPlugin('asking', true);
    await host.load(plain);
    await host.load(asking);
    const request = { workflow: 'create', step: 'loot', character: noInput };
    const locked = { states: { 'create#loot': { limits: [{ options: ['x:item:a', 'x:item:b'], max: 0 }] } } };

    await expect(host.options(keyOf(plain), request, { entries })).resolves.toEqual({});
    await expect(host.validateStep(keyOf(plain), request, { entries })).resolves.toEqual([]);
    expect(search).not.toHaveBeenCalled();
    expect(workers[0]!.requests.flatMap((sent) => (sent.type === 'call' ? [sent.operation] : []))).toEqual([
      'options',
      'validateStep',
    ]);

    await expect(host.options(keyOf(asking), request, { entries })).resolves.toEqual(locked);
    await expect(host.validateStep(keyOf(asking), request, { entries })).resolves.toEqual([
      { code: 'offered', message: 'x:item:a,x:item:b' },
    ]);
  });

  it('answers a plugin that loads every entry of twenty long lists', async () => {
    const trinkets = Array.from({ length: 500 }, (_, index): Entry => {
      const id = `x:item:trinket-${String(index).padStart(4, '0')}` as const;
      return { id, type: 'item', name: { en: id }, description: { en: 'x'.repeat(1000) }, data: { n: index } };
    });
    const byId = new Map<string, Entry>(trinkets.map((entry) => [entry.id, entry]));
    const entries: RuleEntrySource = {
      resolve: (ids) => Promise.resolve(Object.fromEntries(ids.map((id) => [id, byId.get(id) ?? null]))),
      search: () => Promise.resolve(trinkets.map((entry) => ({ entry }))),
    };
    const { host, workers } = hostWithFakes();
    const plugin = offeringPlugin('trinkets', true, 20);
    await host.load(plugin);

    const { states } = await host.options(
      keyOf(plugin),
      { workflow: 'create', step: 'loot', character: noInput },
      { entries },
    );

    expect(Object.values(states!).map(({ limits }) => limits![0]!.options.length)).toEqual(Array(20).fill(500));
    expect(workers[0]!.requests.filter((sent) => sent.type === 'call')).toHaveLength(2);
  });

  it('never shows the entries of one source in a call with another', async () => {
    const sourceOf = (n: number): RuleEntrySource => ({
      resolve: () => Promise.resolve({ 'x:item:a': { ...numbered['x:item:a']!, data: { n } } }),
    });
    const { host } = hostWithFakes();
    await host.load(lookupPlugin);
    const character = { ...noInput, entries: [{ id: 'x:item:a' }] };
    const totals = [sourceOf(1), sourceOf(7)].map((entries) =>
      host.deriveStats(keyOf(lookupPlugin), character, { entries }),
    );

    await expect(Promise.all(totals)).resolves.toEqual([{ values: { total: 1 } }, { values: { total: 7 } }]);
    await expect(host.deriveStats(keyOf(lookupPlugin), character)).resolves.toEqual({ values: { total: 0 } });
  });

  it('gives up after the maximum number of entry rounds', async () => {
    const chain = (index: number): Entry => ({
      id: `x:item:e${index}`,
      type: 'item',
      name: { en: `E${index}` },
      data: { n: 1, next: `x:item:e${index + 1}` },
    });
    const deepLookup = scriptBundle(
      'deep',
      `definePlugin({
        deriveStats(character, host) {
          let id = character.entries[0].id;
          let depth = 0;
          while (id) { const entry = host.entries.get(id); if (!entry) break; depth += 1; id = entry.data.next; }
          return { values: { depth } };
        },
        resolveRoll() { return { dice: [] }; },
      });`,
    );
    const { host } = hostWithFakes({}, { maxEntryRounds: 2 });
    const entries: RuleEntrySource = {
      resolve: (ids) =>
        Promise.resolve(Object.fromEntries(ids.map((id) => [id, chain(Number(id.slice('x:item:e'.length)))]))),
    };
    await host.load(deepLookup);

    await expect(
      host.deriveStats(keyOf(deepLookup), { ...noInput, entries: [{ id: 'x:item:e0' }] }, { entries }),
    ).rejects.toMatchObject({
      kind: PluginErrorKind.MissingEntry,
      missingEntries: ['x:item:e2'],
    });
  });

  it('reports a failing source as a missing entry', async () => {
    const entries: RuleEntrySource = { resolve: () => Promise.reject(new Error('offline')) };
    const { host } = hostWithFakes();
    await host.load(lookupPlugin);

    await expect(
      host.deriveStats(keyOf(lookupPlugin), { ...noInput, entries: [{ id: 'x:item:a' }] }, { entries }),
    ).rejects.toMatchObject({
      kind: PluginErrorKind.MissingEntry,
      message: expect.stringContaining('offline') as string,
    });
  });

  it('keeps every loaded version of a system apart, also after a restart', () =>
    withFakeTimers(async () => {
      const version = (value: string, n: number): PluginBundle => {
        const bundle = scriptBundle(
          'demo',
          `definePlugin({ deriveStats() { return { values: { n: ${n} } }; }, resolveRoll() { return { dice: [] }; } });`,
        );
        return { ...bundle, manifest: { ...bundle.manifest, version: value } };
      };
      const older = version('1.2.0', 1);
      const newer = version('2.0.0', 2);
      const { host, workers } = hostWithFakes();
      await host.load(older);
      await host.load(newer);
      await host.load(hostileBundles.infiniteLoop);

      await expect(host.deriveStats(keyOf(older), noInput)).resolves.toEqual({ values: { n: 1 } });
      await expect(host.deriveStats(keyOf(newer), noInput)).resolves.toEqual({ values: { n: 2 } });

      const hanging = host.deriveStats(keyOf(hostileBundles.infiniteLoop), noInput);
      const hangingAssertion = expect(hanging).rejects.toMatchObject({ kind: PluginErrorKind.Timeout });
      await vi.advanceTimersByTimeAsync(60);
      await hangingAssertion;

      await expect(host.deriveStats(keyOf(older), noInput)).resolves.toEqual({ values: { n: 1 } });
      await expect(host.deriveStats(keyOf(newer), noInput)).resolves.toEqual({ values: { n: 2 } });
      expect(workers).toHaveLength(2);
    }));
});
