import { describe, expect, it, vi } from 'vitest';

import { bundledPlugins, golden, hostilePlugins, hostScripts, type PluginBundle } from '@dm-tool/system-api';

import { PluginError } from '../plugin-error';
import { PluginErrorKind } from '../plugin-error-kind';
import { createWorkerPluginHost, type PluginWorker } from './create-worker-plugin-host';
import { createPluginRuntime, toPluginError } from './plugin-runtime';
import type { WorkerMessage, WorkerRequest, WorkerResponse } from './worker-protocol';

const derive = golden.find((testCase) => testCase.operation === 'deriveStats')!;

const slowPlugin: PluginBundle = {
  manifest: { id: 'slow', version: '0.0.0', api: '2.0' },
  source: 'definePlugin({ deriveStats() { return { slow: true }; }, resolveRoll() { return {}; } });',
  entries: {},
};

const futurePlugin: PluginBundle = {
  ...slowPlugin,
  manifest: { id: 'future', version: '0.0.0', api: '9.0' },
};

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
  private readonly runtime = createPluginRuntime(hostScripts);
  private readonly listeners: ((event: Event) => void)[] = [];
  private readonly errorListeners: ((event: Event) => void)[] = [];

  postMessage(request: WorkerRequest) {
    this.requests.push(request);
    if (request.type === 'call' && request.pluginId === hostilePlugins.infiniteLoop.manifest.id) {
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
      const result =
        request.type === 'load'
          ? this.runtime.load(request.bundle)
          : this.runtime.call(request.pluginId, request.operation, request.input, request.seed);
      response = { id: request.id, ok: true, result };
    } catch (error) {
      const failure = toPluginError(error, 'unknown', 'unknown');
      response = { id: request.id, ok: false, error: { ...failure, detail: failure.detail } };
    }
    this.emit(response);
  }
}

function hostWithFakes(options: FakeOptions = {}) {
  const workers: FakeWorker[] = [];
  const host = createWorkerPluginHost({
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

  it('answers deriveStats and resolveRoll through the worker', async () => {
    const { host } = hostWithFakes();
    const derive = golden.find((testCase) => testCase.operation === 'deriveStats')!;
    const roll = golden.find((testCase) => testCase.operation === 'resolveRoll')!;

    await host.load(bundledPlugins.dnd2024);

    await expect(host.deriveStats(derive.plugin, derive.input)).resolves.toEqual(derive.expected);
    await expect(host.resolveRoll(roll.plugin, roll.input, roll.seed)).resolves.toEqual(roll.expected);
  });

  it('turns a worker failure into a typed PluginError', async () => {
    const { host } = hostWithFakes();
    await host.load(bundledPlugins.dnd2024);

    const failure = host.deriveStats('dnd-2024', { classId: 'nope' });

    await expect(failure).rejects.toBeInstanceOf(PluginError);
    await expect(failure).rejects.toMatchObject({ kind: PluginErrorKind.ScriptError, pluginId: 'dnd-2024' });
  });

  it('stops a hanging worker after the timeout and reloads the plugins in a new one', async () => {
    vi.useFakeTimers();
    try {
      const { host, workers } = hostWithFakes();
      await host.load(bundledPlugins.dnd2024);
      await host.load(hostilePlugins.infiniteLoop);

      const hanging = host.deriveStats('hostile-infinite-loop', {});
      const assertion = expect(hanging).rejects.toMatchObject({
        kind: PluginErrorKind.Timeout,
        pluginId: 'hostile-infinite-loop',
        message: expect.stringContaining('50 ms') as string,
      });
      await vi.advanceTimersByTimeAsync(60);
      await assertion;

      expect(workers[0]!.terminated).toBe(true);

      const derive = golden.find((testCase) => testCase.operation === 'deriveStats')!;
      await expect(host.deriveStats(derive.plugin, derive.input)).resolves.toEqual(derive.expected);
      expect(workers).toHaveLength(2);
      expect(workers[1]!.requests.filter((request) => request.type === 'load')).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('starts the time limit of a request only when the worker gets it', () =>
    withFakeTimers(async () => {
      const { host } = hostWithFakes({ delays: { slow: 40 } });
      await host.load(slowPlugin);

      const first = host.deriveStats('slow', {});
      const second = host.deriveStats('slow', {});
      await vi.advanceTimersByTimeAsync(100);

      await expect(first).resolves.toEqual({ slow: true });
      await expect(second).resolves.toEqual({ slow: true });
    }));

  it('fails only the hanging request and loads a queued plugin on the new worker', () =>
    withFakeTimers(async () => {
      const { host, workers } = hostWithFakes();
      await host.load(hostilePlugins.infiniteLoop);

      const hanging = host.deriveStats('hostile-infinite-loop', {});
      const hangingAssertion = expect(hanging).rejects.toMatchObject({ kind: PluginErrorKind.Timeout });
      const load = host.load(bundledPlugins.dnd2024);
      await vi.advanceTimersByTimeAsync(60);

      await hangingAssertion;
      await expect(load).resolves.toBeUndefined();
      await expect(host.deriveStats(derive.plugin, derive.input)).resolves.toEqual(derive.expected);
      expect(workers).toHaveLength(2);
    }));

  it('reloads the plugins before queued calls continue on the new worker', () =>
    withFakeTimers(async () => {
      const { host, workers } = hostWithFakes();
      await host.load(bundledPlugins.dnd2024);
      await host.load(hostilePlugins.infiniteLoop);

      const hanging = host.deriveStats('hostile-infinite-loop', {});
      const hangingAssertion = expect(hanging).rejects.toMatchObject({ kind: PluginErrorKind.Timeout });
      const queued = host.deriveStats(derive.plugin, derive.input);
      await vi.advanceTimersByTimeAsync(60);

      await hangingAssertion;
      await expect(queued).resolves.toEqual(derive.expected);
      expect(workers[1]!.requests.map((request) => request.type)).toEqual(['load', 'load', 'call']);
    }));

  it('does not reload a plugin whose load failed', () =>
    withFakeTimers(async () => {
      const { host, workers } = hostWithFakes();
      await host.load(hostilePlugins.infiniteLoop);
      await expect(host.load(futurePlugin)).rejects.toMatchObject({ kind: PluginErrorKind.UnsupportedApi });

      const hanging = host.deriveStats('hostile-infinite-loop', {});
      const hangingAssertion = expect(hanging).rejects.toMatchObject({ kind: PluginErrorKind.Timeout });
      await vi.advanceTimersByTimeAsync(60);
      await hangingAssertion;
      await host.load(bundledPlugins.dnd2024);

      expect(loadsOf(workers[1]!)).toEqual(['hostile-infinite-loop', 'dnd-2024']);
    }));

  it('starts the time limit of the first request only after the worker is ready', () =>
    withFakeTimers(async () => {
      const { host, workers } = hostWithFakes({ readyDelay: 200 });

      const load = host.load(bundledPlugins.dnd2024);
      await vi.advanceTimersByTimeAsync(150);
      expect(workers[0]!.requests).toHaveLength(0);
      await vi.advanceTimersByTimeAsync(100);

      await expect(load).resolves.toBeUndefined();
      await expect(host.deriveStats(derive.plugin, derive.input)).resolves.toEqual(derive.expected);
      expect(workers).toHaveLength(1);
    }));

  it('rejects the queued requests once when the worker fails to start', async () => {
    const { host, workers } = hostWithFakes({ crashOnStart: true });

    const load = host.load(bundledPlugins.dnd2024);
    const queued = host.deriveStats(derive.plugin, derive.input);

    await expect(load).rejects.toMatchObject({
      kind: PluginErrorKind.ScriptError,
      message: expect.stringContaining('failed to start') as string,
    });
    await expect(queued).rejects.toMatchObject({ kind: PluginErrorKind.ScriptError });
    expect(workers).toHaveLength(1);
    expect(workers[0]!.terminated).toBe(true);
  });

  it('rejects the queued requests when the worker never reports ready', () =>
    withFakeTimers(async () => {
      const { host } = hostWithFakes({ readyDelay: 10_000 });

      const load = host.load(bundledPlugins.dnd2024);
      const assertion = expect(load).rejects.toMatchObject({ message: expect.stringContaining('500 ms') as string });
      await vi.advanceTimersByTimeAsync(600);

      await assertion;
    }));

  it('rejects the running and the queued requests on dispose', async () => {
    const { host } = hostWithFakes();
    await host.load(hostilePlugins.infiniteLoop);

    const hanging = host.deriveStats('hostile-infinite-loop', {});
    const queued = host.deriveStats('hostile-infinite-loop', {});
    host.dispose();

    await expect(hanging).rejects.toMatchObject({ kind: PluginErrorKind.ScriptError });
    await expect(queued).rejects.toMatchObject({ kind: PluginErrorKind.ScriptError });
  });
});
