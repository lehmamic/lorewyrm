import type { PluginBundle } from '../v1/contract.ts';
import type { GoldenCase } from '../v1/schema-types.ts';
import { createFakeHost, type FakeHost } from './fake-host.ts';

export type GoldenOutcome = {
  name: string;
  passed: boolean;
  expected: unknown;
  actual: unknown;
};

function deepEqual(left: unknown, right: unknown): boolean {
  return JSON.stringify(sortKeys(left)) === JSON.stringify(sortKeys(right));
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeys);
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, sortKeys((value as Record<string, unknown>)[key])]),
    );
  }
  return value;
}

export function runGoldenCase(host: FakeHost, pluginId: string, testCase: GoldenCase): GoldenOutcome {
  const options = { seed: testCase.seed, locale: testCase.locale };
  try {
    const actual = host.call(pluginId, testCase.operation, testCase.input, options);
    const passed = testCase.error === undefined && deepEqual(actual, testCase.expected);
    return { name: testCase.name, passed, expected: testCase.expected ?? { error: testCase.error }, actual };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const passed = testCase.error !== undefined && message.startsWith(testCase.error);
    return {
      name: testCase.name,
      passed,
      expected: testCase.expected ?? { error: testCase.error },
      actual: { error: message },
    };
  }
}

export function runGoldenCases(bundle: PluginBundle, cases: GoldenCase[], host?: FakeHost): GoldenOutcome[] {
  const target = host ?? createFakeHost();
  if (!host) {
    target.load(bundle);
  }
  return cases.map((testCase) => runGoldenCase(target, bundle.manifest.id, testCase));
}

export { deepEqual as goldenEqual };
