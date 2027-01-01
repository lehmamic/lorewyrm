import { type PluginBundle, pluginKey, type PluginOperation } from '@lorewyrm/plugin-api';
import {
  type AdditionTerms,
  askWithOfferedEntries,
  type CharacterDraft,
  type ChoiceIssue,
  type CraftingRecipes,
  type DerivedStats,
  type DifficultyResult,
  type Entry,
  type FailedPlugin,
  type HazardAnswer,
  type HoldingAnswer,
  migrateChoices,
  type OptionDescriptions,
  type PluginCallOptions,
  PluginError,
  PluginErrorKind,
  type PluginHost,
  type RollDescription,
  type RollResult,
  type RuleEntrySource,
  type StatblockChoice,
  type StatblockData,
  type StatblockView,
  type StepIssue,
  type StepOptions,
  type StepRequest,
} from '@lorewyrm/shared/rule-engine';

import type { CallRequest, LoadRequest, WorkerMessage, WorkerRequest, WorkerResponse } from './worker-protocol';

export type PluginWorker = {
  postMessage: (message: WorkerRequest) => void;
  terminate: () => void;
  addEventListener: (type: 'message' | 'error', listener: (event: Event) => void) => void;
};

export type WorkerPluginHostOptions = {
  timeoutMs?: number;
  startTimeoutMs?: number;
  createWorker?: () => PluginWorker;
  maxEntryRounds?: number;
};

export const defaultPluginTimeoutMs = 1000;

export const defaultWorkerStartTimeoutMs = 10_000;

export const defaultMaxEntryRounds = 8;

type Job = {
  payload: RequestPayload;
  pluginId: string;
  operation: string;
  plugin: FailedPlugin | undefined;
  resolve: (result: unknown) => void;
  reject: (error: PluginError) => void;
};

type Running = { id: number; job: Job; timer: ReturnType<typeof setTimeout> };

type RequestPayload = LoadRequest | CallRequest;

function createModuleWorker(): PluginWorker {
  return new Worker(new URL('./plugin-worker.ts', import.meta.url), { type: 'module' });
}

export function createWorkerPluginHost(options: WorkerPluginHostOptions = {}): PluginHost {
  const timeoutMs = options.timeoutMs ?? defaultPluginTimeoutMs;
  const startTimeoutMs = options.startTimeoutMs ?? defaultWorkerStartTimeoutMs;
  const createWorker = options.createWorker ?? createModuleWorker;
  const maxEntryRounds = options.maxEntryRounds ?? defaultMaxEntryRounds;
  const bundles = new Map<string, PluginBundle>();
  const resolvedEntries = new WeakMap<RuleEntrySource, Map<string, Entry | null>>();
  const queue: Job[] = [];
  let running: Running | null = null;
  let worker: PluginWorker | null = null;
  let ready = false;
  let startTimer: ReturnType<typeof setTimeout> | null = null;
  let nextId = 1;

  function failure(job: Job, kind: PluginErrorKind, detail: string, plugin: FailedPlugin | undefined) {
    return new PluginError(kind, job.pluginId, job.operation, detail, [], plugin);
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
      job.reject(failure(job, PluginErrorKind.ScriptError, detail, undefined));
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
    job.reject(failure(job, kind, detail, job.plugin));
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
      const { kind, pluginId, operation, detail, missingEntries } = response.error;
      job.reject(new PluginError(kind, pluginId, operation, detail, missingEntries, job.plugin));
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
      pluginId: pluginKey(bundle.manifest),
      operation: 'load',
      plugin: bundle.manifest,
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
      const plugin = payload.type === 'load' ? payload.bundle.manifest : bundles.get(pluginId)?.manifest;
      queue.push({ payload, pluginId, operation, plugin, resolve, reject });
      pump();
    });
  }

  async function resolveMissing(source: RuleEntrySource, cache: Map<string, Entry | null>, error: PluginError) {
    try {
      const resolved = await source.resolve(error.missingEntries);
      for (const id of error.missingEntries) {
        cache.set(id, resolved[id] ?? null);
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
      throw new PluginError(
        PluginErrorKind.MissingEntry,
        error.pluginId,
        error.operation,
        `could not load the entries ${error.missingEntries.join(', ')} (${message}).`,
        error.missingEntries,
      );
    }
  }

  function cacheOf(source: RuleEntrySource): Map<string, Entry | null> {
    const cache = resolvedEntries.get(source) ?? new Map<string, Entry | null>();
    resolvedEntries.set(source, cache);
    return cache;
  }

  async function call(
    pluginId: string,
    operation: PluginOperation,
    input: unknown,
    seed: number,
    { locale = 'en', entries }: PluginCallOptions = {},
  ) {
    const cache = entries && cacheOf(entries);
    for (let round = 0; ; round++) {
      try {
        return await enqueue(
          {
            type: 'call',
            pluginId,
            operation,
            input,
            seed,
            locale,
            entries: Object.fromEntries(cache ?? []),
            strictEntries: entries !== undefined,
          },
          pluginId,
          operation,
        );
      } catch (error) {
        const isMissing = error instanceof PluginError && error.kind === PluginErrorKind.MissingEntry;
        if (!isMissing || !entries || !cache || round >= maxEntryRounds) {
          throw error;
        }
        await resolveMissing(entries, cache, error);
      }
    }
  }

  async function askOptions(pluginId: string, request: StepRequest, callOptions?: PluginCallOptions) {
    return (await call(pluginId, 'options', request, 0, callOptions)) as StepOptions;
  }

  async function askStep(pluginId: string, request: StepRequest, callOptions?: PluginCallOptions) {
    const bundle = bundles.get(pluginId);
    return (
      bundle &&
      askWithOfferedEntries(bundle, request, callOptions?.entries, (asked) => askOptions(pluginId, asked, callOptions))
    );
  }

  return {
    load: async (bundle) => {
      const key = pluginKey(bundle.manifest);
      await enqueue({ type: 'load', bundle }, key, 'load');
      bundles.set(key, bundle);
    },
    deriveStats: async (pluginId, character, callOptions) =>
      (await call(pluginId, 'deriveStats', character, 0, callOptions)) as DerivedStats,
    resolveRoll: async (pluginId, request, seed, callOptions) =>
      (await call(pluginId, 'resolveRoll', request, seed, callOptions)) as RollResult,
    validateChoices: async (pluginId, draft, callOptions) =>
      (await call(pluginId, 'validateChoices', draft, 0, callOptions)) as ChoiceIssue[],
    describeRolls: async (pluginId, request, callOptions) =>
      (await call(pluginId, 'describeRolls', request, 0, callOptions)) as RollDescription[],
    difficulty: async (pluginId, request, callOptions) =>
      (await call(pluginId, 'difficulty', request, 0, callOptions)) as DifficultyResult,
    options: async (pluginId, request, callOptions) =>
      (await askStep(pluginId, request, callOptions))?.options ?? askOptions(pluginId, request, callOptions),
    validateStep: async (pluginId, request, callOptions) => {
      const asked = await askStep(pluginId, request, callOptions);
      return (await call(pluginId, 'validateStep', asked?.request ?? request, 0, callOptions)) as StepIssue[];
    },
    readStatblock: async (pluginId, request, callOptions) =>
      (await call(pluginId, 'readStatblock', request, 0, callOptions)) as StatblockData,
    statblockChoices: async (pluginId, request, callOptions) =>
      (await call(pluginId, 'statblockChoices', request, 0, callOptions)) as StatblockChoice[],
    describeStatblock: async (pluginId, request, callOptions) =>
      (await call(pluginId, 'describeStatblock', request, 0, callOptions)) as StatblockView,
    describeOptions: async (pluginId, request, callOptions) =>
      (await call(pluginId, 'describeOptions', request, 0, callOptions)) as OptionDescriptions,
    crafting: async (pluginId, request, callOptions) =>
      (await call(pluginId, 'crafting', request, 0, callOptions)) as CraftingRecipes,
    hazard: async (pluginId, request, callOptions) =>
      (await call(pluginId, 'hazard', request, 0, callOptions)) as HazardAnswer,
    holding: async (pluginId, request, callOptions) =>
      (await call(pluginId, 'holding', request, 0, callOptions)) as HoldingAnswer,
    additionTerms: async (pluginId, request, callOptions) =>
      (await call(pluginId, 'additionTerms', request, 0, callOptions)) as AdditionTerms,
    migrate: (pluginId, request, callOptions) =>
      migrateChoices(
        request,
        async (choices) => (await call(pluginId, 'migrate', choices, 0, callOptions)) as CharacterDraft,
      ),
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
        job.reject(failure(job, PluginErrorKind.ScriptError, detail, undefined));
      }
    },
  };
}
