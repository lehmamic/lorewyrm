import type { DerivedStats, PluginBundle, PluginOperation, RollResult } from '@dm-tool/system-api';

import { PluginError } from '../plugin-error';
import { PluginErrorKind } from '../plugin-error-kind';
import type { PluginHost } from '../plugin-host';
import type { WorkerMessage, WorkerRequest, WorkerResponse } from './worker-protocol';

export type PluginWorker = {
  postMessage: (message: WorkerRequest) => void;
  terminate: () => void;
  addEventListener: (type: 'message' | 'error', listener: (event: Event) => void) => void;
};

export type WorkerPluginHostOptions = {
  timeoutMs?: number;
  startTimeoutMs?: number;
  createWorker?: () => PluginWorker;
};

export const defaultPluginTimeoutMs = 1000;

export const defaultWorkerStartTimeoutMs = 10_000;

type Job = {
  payload: RequestPayload;
  pluginId: string;
  operation: string;
  resolve: (result: unknown) => void;
  reject: (error: PluginError) => void;
};

type Running = { id: number; job: Job; timer: ReturnType<typeof setTimeout> };

type RequestPayload =
  | { type: 'load'; bundle: PluginBundle }
  | { type: 'call'; pluginId: string; operation: PluginOperation; input: unknown; seed: number };

function createModuleWorker(): PluginWorker {
  return new Worker(new URL('./plugin-worker.ts', import.meta.url), { type: 'module' });
}

export function createWorkerPluginHost(options: WorkerPluginHostOptions = {}): PluginHost {
  const timeoutMs = options.timeoutMs ?? defaultPluginTimeoutMs;
  const startTimeoutMs = options.startTimeoutMs ?? defaultWorkerStartTimeoutMs;
  const createWorker = options.createWorker ?? createModuleWorker;
  const bundles = new Map<string, PluginBundle>();
  const queue: Job[] = [];
  let running: Running | null = null;
  let worker: PluginWorker | null = null;
  let ready = false;
  let startTimer: ReturnType<typeof setTimeout> | null = null;
  let nextId = 1;

  function failure(job: Job, kind: PluginErrorKind, detail: string) {
    return new PluginError(kind, job.pluginId, job.operation, detail);
  }

  function stopWorker() {
    if (startTimer) {
      clearTimeout(startTimer);
      startTimer = null;
    }
    worker?.terminate();
    worker = null;
    ready = false;
  }

  function failStart(detail: string) {
    stopWorker();
    for (const job of queue.splice(0)) {
      job.reject(failure(job, PluginErrorKind.ScriptError, detail));
    }
  }

  function markReady() {
    if (startTimer) {
      clearTimeout(startTimer);
      startTimer = null;
    }
    ready = true;
    pump();
  }

  function abortRunning(kind: PluginErrorKind, detail: string) {
    if (!running) {
      return;
    }
    const { job, timer } = running;
    clearTimeout(timer);
    running = null;
    stopWorker();
    job.reject(failure(job, kind, detail));
    pump();
  }

  function handle(response: WorkerResponse) {
    if (!running || response.id !== running.id) {
      return;
    }
    const { job, timer } = running;
    clearTimeout(timer);
    running = null;
    if (response.ok) {
      job.resolve(response.result);
    } else {
      const { kind, pluginId, operation, detail } = response.error;
      job.reject(new PluginError(kind, pluginId, operation, detail));
    }
    pump();
  }

  function ensureWorker(): PluginWorker {
    if (worker) {
      return worker;
    }
    const created = createWorker();
    created.addEventListener('message', (event) => {
      if (created !== worker) {
        return;
      }
      const message = (event as MessageEvent<WorkerMessage>).data;
      if ('type' in message) {
        markReady();
      } else {
        handle(message);
      }
    });
    created.addEventListener('error', (event) => {
      event.preventDefault();
      if (created !== worker) {
        return;
      }
      const message = event instanceof ErrorEvent ? event.message : 'unknown error';
      if (!ready) {
        failStart(`the worker failed to start (${message}).`);
      } else if (running) {
        abortRunning(PluginErrorKind.ScriptError, `the worker crashed (${message}).`);
      } else {
        stopWorker();
      }
    });
    worker = created;
    ready = false;
    startTimer = setTimeout(() => failStart(`the worker did not start within ${startTimeoutMs} ms.`), startTimeoutMs);
    const reloads = [...bundles.values()].map<Job>((bundle) => ({
      payload: { type: 'load', bundle },
      pluginId: bundle.manifest.id,
      operation: 'load',
      resolve: () => undefined,
      reject: () => undefined,
    }));
    queue.unshift(...reloads);
    return created;
  }

  function pump() {
    if (running || queue.length === 0) {
      return;
    }
    const target = ensureWorker();
    if (!ready) {
      return;
    }
    const job = queue.shift()!;
    const id = nextId++;
    const timer = setTimeout(
      () =>
        abortRunning(PluginErrorKind.Timeout, `exceeded the time limit of ${timeoutMs} ms, the worker was stopped.`),
      timeoutMs,
    );
    running = { id, job, timer };
    target.postMessage({ id, ...job.payload });
  }

  function enqueue(payload: RequestPayload, pluginId: string, operation: string) {
    return new Promise<unknown>((resolve, reject) => {
      queue.push({ payload, pluginId, operation, resolve, reject });
      pump();
    });
  }

  function call(pluginId: string, operation: PluginOperation, input: unknown, seed: number) {
    return enqueue({ type: 'call', pluginId, operation, input, seed }, pluginId, operation);
  }

  return {
    load: async (bundle) => {
      await enqueue({ type: 'load', bundle }, bundle.manifest.id, 'load');
      bundles.set(bundle.manifest.id, bundle);
    },
    deriveStats: async (pluginId, character) => (await call(pluginId, 'deriveStats', character, 0)) as DerivedStats,
    resolveRoll: async (pluginId, request, seed) => (await call(pluginId, 'resolveRoll', request, seed)) as RollResult,
    dispose: () => {
      const detail = 'the plugin host was disposed.';
      const pending = queue.splice(0);
      if (running) {
        clearTimeout(running.timer);
        pending.unshift(running.job);
        running = null;
      }
      stopWorker();
      for (const job of pending) {
        job.reject(failure(job, PluginErrorKind.ScriptError, detail));
      }
    },
  };
}
