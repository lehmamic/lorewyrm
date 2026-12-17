import { createWorkerPluginHost, PluginError, type PluginHost } from '@dm-tool/shared/rule-engine';
import { bundledPlugins, golden, hostilePlugins, type PluginBundle } from '@dm-tool/system-api';

const characters = 1_000;
const runs = 5;

const sandboxProbe: PluginBundle = {
  manifest: { id: 'sandbox-probe', version: '0.0.0', api: '2.0' },
  source: `definePlugin({
    deriveStats() {
      const probe = (read) => { try { return String(read()); } catch (error) { return 'blocked'; } };
      return {
        random: probe(() => Math.random()),
        globalRandom: probe(() => globalThis.Math.random()),
        globalDate: typeof globalThis.Date,
        functionDate: probe(() => typeof new Function('return Date')()),
        fetch: typeof globalThis.fetch,
      };
    },
    resolveRoll() { return {}; },
  });`,
  entries: {},
};

type LimitResult = { kind: string; message: string; elapsedMs: number };

async function callGolden(host: PluginHost, testCase: (typeof golden)[number]) {
  return testCase.operation === 'deriveStats'
    ? host.deriveStats(testCase.plugin, testCase.input)
    : host.resolveRoll(testCase.plugin, testCase.input, testCase.seed);
}

async function limit(host: PluginHost, bundle: (typeof hostilePlugins)[keyof typeof hostilePlugins]) {
  await host.load(bundle);
  const start = performance.now();
  try {
    await host.deriveStats(bundle.manifest.id, {});
    return { kind: 'none', message: 'no error', elapsedMs: performance.now() - start };
  } catch (error) {
    const kind = error instanceof PluginError ? error.kind : 'unexpected';
    return {
      kind,
      message: error instanceof Error ? error.message : String(error),
      elapsedMs: performance.now() - start,
    };
  }
}

function median(values: number[]) {
  return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!;
}

async function run() {
  const character = golden.find((testCase) => testCase.name === 'fighter level 5, chain mail and shield')!.input;

  const coldStart = performance.now();
  const host = createWorkerPluginHost();
  await host.load(bundledPlugins.dnd2024);
  await host.deriveStats('dnd-2024', character);
  const coldStartMs = performance.now() - coldStart;

  await host.load(bundledPlugins.v2Demo);
  const results: Record<string, unknown> = {};
  for (const testCase of golden) {
    results[testCase.name] = await callGolden(host, testCase);
  }

  await host.load(sandboxProbe);
  const sandbox = await host.deriveStats(sandboxProbe.manifest.id, {});

  const sequential: number[] = [];
  const batch: number[] = [];
  for (let run = 0; run < runs; run++) {
    let start = performance.now();
    for (let i = 0; i < characters; i++) {
      await host.deriveStats('dnd-2024', character);
    }
    sequential.push((performance.now() - start) / characters);

    start = performance.now();
    await Promise.all(Array.from({ length: characters }, () => host.deriveStats('dnd-2024', character)));
    batch.push((performance.now() - start) / characters);
  }

  const limits: Record<string, LimitResult> = {};
  for (const [name, bundle] of Object.entries(hostilePlugins)) {
    limits[name] = await limit(host, bundle);
  }

  host.dispose();
  const respawnStart = performance.now();
  const recovered = await host.deriveStats('dnd-2024', character);
  const respawnMs = performance.now() - respawnStart;
  host.dispose();

  return {
    golden: results,
    limits,
    recovered,
    sandbox,
    timings: {
      coldStartMs,
      warmSequentialPerCharacterMs: median(sequential),
      warmBatchPerCharacterMs: median(batch),
      respawnAndReloadMs: respawnMs,
      characters,
      runs,
      userAgent: navigator.userAgent,
    },
  };
}

const output = document.getElementById('report')!;

run().then(
  (report) => {
    output.textContent = JSON.stringify(report, null, 2);
    Object.assign(window, { __pluginSpike: report });
  },
  (error: unknown) => {
    output.textContent = String(error);
    Object.assign(window, { __pluginSpike: { fatal: String(error) } });
  },
);
