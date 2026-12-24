import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, type Page } from '@playwright/test';

import { repositoryRoot } from './paths';

type Bundle = { manifest: { id: string; version: string; api: string }; script: string; pack: { entries: unknown[] } };

type GoldenCase = {
  name: string;
  operation: string;
  seed: number;
  locale?: string;
  input: unknown;
  expected?: unknown;
  error?: string;
};

type WorkerRun = {
  bundles: Bundle[];
  cases: (GoldenCase & { pluginId: string })[];
};

type WorkerReport = {
  loads: Record<string, { ok: boolean; kind?: string }>;
  results: Record<string, { ok: boolean; result?: unknown; detail?: string; kind?: string }>;
};

const pluginRoots = ['src/systems', 'src/packages/plugin-api/fixtures/plugins'];

function pluginKey(manifest: Bundle['manifest']): string {
  return `${manifest.id}@${manifest.version}`;
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

function hostile(id: string, file: string): Bundle {
  return {
    manifest: { id, version: '0.0.0', api: '1.0' },
    script: readFileSync(join(repositoryRoot, 'src/packages/plugin-api/fixtures/hostile', file), 'utf8'),
    pack: { entries: [] },
  };
}

function readCompendiumEntries(dist: string): unknown[] {
  const root = join(dist, 'compendium');
  return existsSync(root)
    ? readdirSync(root).flatMap((pack) => readJson<Bundle['pack']>(join(root, pack, 'pack.json')).entries)
    : [];
}

function readBuiltPlugin(directory: string): Bundle {
  const dist = join(directory, 'dist');
  const pack = readJson<Bundle['pack']>(join(dist, 'pack.json'));
  return {
    manifest: readJson<Bundle['manifest']>(join(dist, 'manifest.json')),
    script: readFileSync(join(dist, 'system.js'), 'utf8'),
    pack: { ...pack, entries: [...pack.entries, ...readCompendiumEntries(dist)] },
  };
}

function pluginWorkerRun(): WorkerRun & { expected: WorkerRun['cases'] } {
  const directories = pluginRoots.flatMap((root) =>
    readdirSync(join(repositoryRoot, root), { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && existsSync(join(repositoryRoot, root, entry.name, 'dist/system.js')))
      .map((entry) => join(repositoryRoot, root, entry.name)),
  );
  if (directories.length === 0) {
    throw new Error('No built rule system plugins found, run npm run build first.');
  }
  const plugins = directories.map((directory) => ({
    bundle: readBuiltPlugin(directory),
    golden: readJson<GoldenCase[]>(join(directory, 'dist/golden.json')),
  }));
  const cases = plugins
    .filter((plugin) => plugin.bundle.manifest.api.startsWith('1.'))
    .flatMap((plugin) =>
      plugin.golden.map((testCase) => ({ ...testCase, pluginId: pluginKey(plugin.bundle.manifest) })),
    );
  return {
    bundles: [
      ...plugins.map((plugin) => plugin.bundle),
      hostile('hostile-deep-recursion', 'deep-recursion.js'),
      hostile('hostile-memory-bomb', 'memory-bomb.js'),
      hostile('hostile-network-access', 'network-access.js'),
    ],
    cases: [
      ...cases,
      {
        name: 'deep recursion',
        pluginId: 'hostile-deep-recursion@0.0.0',
        operation: 'deriveStats',
        seed: 0,
        input: {},
      },
      {
        name: 'network access',
        pluginId: 'hostile-network-access@0.0.0',
        operation: 'deriveStats',
        seed: 0,
        input: {},
      },
      { name: 'memory bomb', pluginId: 'hostile-memory-bomb@0.0.0', operation: 'deriveStats', seed: 0, input: {} },
    ],
    expected: cases,
  };
}

export function pluginWorkerAsset(assetsDirectory: string): string {
  const asset = readdirSync(assetsDirectory).find((file) => /^plugin-worker-.*\.js$/.test(file));
  if (!asset) {
    throw new Error(`No plugin worker asset in ${assetsDirectory}.`);
  }
  return asset;
}

async function runInWorker(page: Page, workerUrl: string, run: WorkerRun): Promise<WorkerReport> {
  return page.evaluate(
    async ({ url, bundles, cases }) => {
      type Message = {
        type?: string;
        id?: number;
        ok?: boolean;
        result?: unknown;
        error?: { kind: string; detail: string };
      };
      const worker = new Worker(url, { type: 'module' });
      const pending = new Map<number, (message: Message) => void>();
      let nextId = 0;
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('the plugin worker did not start')), 15_000);
        worker.addEventListener('error', (event) => reject(new Error(`the plugin worker failed: ${event.message}`)));
        worker.addEventListener('message', (event: MessageEvent<Message>) => {
          if (event.data.type === 'ready') {
            clearTimeout(timer);
            resolve();
          } else if (event.data.id !== undefined) {
            pending.get(event.data.id)?.(event.data);
          }
        });
      });
      const send = (payload: Record<string, unknown>) =>
        new Promise<Message>((resolve) => {
          nextId += 1;
          pending.set(nextId, resolve);
          worker.postMessage({ id: nextId, ...payload });
        });
      const loads: WorkerReport['loads'] = {};
      for (const bundle of bundles) {
        const response = await send({ type: 'load', bundle });
        loads[bundle.manifest.id] = { ok: response.ok === true, kind: response.error?.kind };
      }
      const results: WorkerReport['results'] = {};
      for (const testCase of cases) {
        const response = await send({
          type: 'call',
          pluginId: testCase.pluginId,
          operation: testCase.operation,
          input: testCase.input,
          seed: testCase.seed,
          locale: testCase.locale ?? 'en',
          entries: {},
          strictEntries: false,
        });
        results[`${testCase.pluginId} / ${testCase.name}`] = {
          ok: response.ok === true,
          result: response.result,
          detail: response.error?.detail,
          kind: response.error?.kind,
        };
      }
      worker.terminate();
      return { loads, results };
    },
    { url: workerUrl, ...run },
  );
}

export async function expectPluginsRunInWorker(page: Page, workerUrl: string) {
  const { expected, ...run } = pluginWorkerRun();

  const report = await runInWorker(page, workerUrl, run);

  expect(expected.filter(({ pluginId }) => pluginId.startsWith('dnd-2024@'))).not.toHaveLength(0);
  expect(report.loads['dnd-2024']).toEqual({ ok: true });
  expect(report.loads['v2-demo'], 'production hosts ship only API v1').toEqual({ ok: false, kind: 'unsupported-api' });
  for (const testCase of expected) {
    const outcome = report.results[`${testCase.pluginId} / ${testCase.name}`]!;
    if (testCase.error === undefined) {
      expect(outcome, `${testCase.pluginId} / ${testCase.name}`).toEqual({ ok: true, result: testCase.expected });
    } else {
      expect(outcome.detail, `${testCase.pluginId} / ${testCase.name}`).toMatch(new RegExp(`^${testCase.error}`));
    }
  }
  expect(report.results['hostile-deep-recursion@0.0.0 / deep recursion']?.kind).toBe('recursion-limit');
  expect(report.results['hostile-memory-bomb@0.0.0 / memory bomb']?.kind).toBe('memory-limit');

  const networkAccess = report.results['hostile-network-access@0.0.0 / network access'];
  expect(networkAccess?.ok, networkAccess?.detail).toBe(true);
  const { network, codeFromText } = networkAccess!.result as Record<string, Record<string, string>>;
  const reachable = Object.entries({ ...network, ...codeFromText }).filter(([, state]) => state !== 'blocked');
  expect(network!.fetch).toBe('blocked');
  expect(reachable, 'a plugin reaches the network or runs code from text').toEqual([]);
}
