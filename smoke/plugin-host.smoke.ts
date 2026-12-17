import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, test } from '@playwright/test';

import { collectErrors } from './collect-errors';
import { repositoryRoot } from './paths';

type GoldenCase = { name: string; expected: unknown };

type SpikeReport = {
  fatal?: string;
  golden: Record<string, unknown>;
  limits: Record<string, { kind: string; message: string; elapsedMs: number }>;
  recovered: unknown;
  sandbox: unknown;
  timings: Record<string, unknown>;
};

const goldenCases = JSON.parse(
  readFileSync(join(repositoryRoot, 'src/packages/system-api/fixtures/golden.json'), 'utf8'),
) as GoldenCase[];

test('web runs the rule plugins in a worker with the golden results and stops hostile plugins', async ({ page }) => {
  const collector = collectErrors(page);

  await page.goto('/spike/plugin-host.html');
  const handle = await page.waitForFunction(() => (window as { __pluginSpike?: unknown }).__pluginSpike, undefined, {
    timeout: 45_000,
  });
  const report = (await handle.jsonValue()) as SpikeReport;

  expect(report.fatal).toBeUndefined();
  for (const goldenCase of goldenCases) {
    expect(report.golden[goldenCase.name], goldenCase.name).toEqual(goldenCase.expected);
  }
  expect(Object.fromEntries(Object.entries(report.limits).map(([name, limit]) => [name, limit.kind]))).toEqual({
    infiniteLoop: 'timeout',
    memoryBomb: 'memory-limit',
    deepRecursion: 'recursion-limit',
  });
  for (const [name, limit] of Object.entries(report.limits)) {
    expect(limit.message, name).toContain(`hostile-`);
  }
  expect(report.recovered).toEqual(
    goldenCases.find((goldenCase) => goldenCase.name.startsWith('fighter level 5'))!.expected,
  );
  expect(report.sandbox).toEqual({
    random: 'blocked',
    globalRandom: 'blocked',
    globalDate: 'undefined',
    functionDate: 'undefined',
    fetch: 'undefined',
  });

  console.log(`plugin host timings: ${JSON.stringify({ ...report.timings, limits: report.limits }, null, 2)}`);
  collector.expectNone();
});
