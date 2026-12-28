import { shopErrors } from '../shop.ts';
import type { PluginBundle } from '../v1/contract.ts';
import type { Entry, GoldenCase, StatblockChoice, StepOptions } from '../v1/schema-types.ts';
import { createFakeHost } from './fake-host.ts';
import { goldenEqual, runGoldenCases } from './golden.ts';

export type ContractRun = (bundle: PluginBundle, testCase: GoldenCase) => unknown;

export function verifyPluginContract(
  bundle: PluginBundle,
  cases: GoldenCase[],
  runOrOptions?: ContractRun | { compendium?: readonly Entry[] },
): string[] {
  const failures: string[] = [];
  const operations = new Set(cases.map((testCase) => testCase.operation));
  for (const required of ['deriveStats', 'resolveRoll'] as const) {
    if (!operations.has(required)) {
      failures.push(`${bundle.manifest.id}: the golden cases cover no ${required}.`);
    }
  }

  const execute =
    typeof runOrOptions === 'function'
      ? runOrOptions
      : (() => {
          const host = createFakeHost({ ...runOrOptions, refusesInvalidIds: true });
          host.load(bundle);
          return (_: PluginBundle, testCase: GoldenCase) =>
            host.call(bundle.manifest.id, testCase.operation, testCase.input, {
              seed: testCase.seed,
              locale: testCase.locale,
            });
        })();

  for (const testCase of cases) {
    let actual: unknown;
    let again: unknown;
    try {
      actual = execute(bundle, testCase);
      again = execute(bundle, testCase);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (testCase.error === undefined || !message.startsWith(testCase.error)) {
        failures.push(`${bundle.manifest.id} / ${testCase.name}: ${message}`);
      }
      continue;
    }
    const shop = testCase.operation === 'options' ? (actual as StepOptions).shop : undefined;
    failures.push(
      ...(shop ? shopErrors(shop) : []).map((error) => `${bundle.manifest.id} / ${testCase.name}: ${error}`),
    );
    if (testCase.error !== undefined) {
      failures.push(`${bundle.manifest.id} / ${testCase.name}: expected the error ${testCase.error}.`);
    } else if (!goldenEqual(actual, testCase.expected)) {
      failures.push(
        `${bundle.manifest.id} / ${testCase.name}: expected ${JSON.stringify(testCase.expected)}, got ${JSON.stringify(actual)}.`,
      );
    } else if (!goldenEqual(actual, again)) {
      failures.push(`${bundle.manifest.id} / ${testCase.name}: the same seed gave different results.`);
    } else if (testCase.operation === 'statblockChoices') {
      const problems = statblockChoiceProblems(actual as StatblockChoice[]);
      failures.push(...problems.map((problem) => `${bundle.manifest.id} / ${testCase.name}: ${problem}`));
    }
  }
  return failures;
}

function repeated(items: readonly { id: string }[]): string[] {
  return [...new Set(items.map(({ id }) => id).filter((id, index, ids) => ids.indexOf(id) !== index))];
}

function statblockChoiceProblems(choices: readonly StatblockChoice[]): string[] {
  return [
    ...repeated(choices).map((id) => `two choices have the id "${id}". Give every choice an id of its own.`),
    ...choices.flatMap(({ id, count, options }) => [
      ...repeated(options).map(
        (option) => `the choice "${id}" has two options "${option}". Give every option an id of its own.`,
      ),
      ...(count > options.length
        ? [
            `the choice "${id}" asks for ${count} of ${options.length} options, so it stays open forever. Lower count or add options.`,
          ]
        : []),
    ]),
  ];
}

export { runGoldenCases };
