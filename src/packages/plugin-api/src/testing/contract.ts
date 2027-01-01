import { additionTermsErrors } from '../additions.ts';
import { hazardAnswerErrors } from '../hazard.ts';
import { holdingAnswerErrors } from '../holding.ts';
import { shopErrors } from '../shop.ts';
import type { PluginBundle } from '../v1/contract.ts';
import type {
  AdditionTerms,
  AdditionTermsRequest,
  CraftingRecipes,
  Entry,
  GoldenCase,
  HazardAnswer,
  HoldingAnswer,
  StatblockChoice,
  StepOptions,
} from '../v1/schema-types.ts';
import { createFakeHost, type FakeHost } from './fake-host.ts';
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
  if (bundle.pack.crafting && !operations.has('crafting')) {
    failures.push(`${bundle.manifest.id}: the pack declares crafting, so add a golden case of crafting.`);
  }
  if (bundle.pack.holding && !operations.has('holding')) {
    failures.push(`${bundle.manifest.id}: the pack declares a holding, so add a golden case of holding.`);
  }

  const execute =
    typeof runOrOptions === 'function'
      ? runOrOptions
      : (() => {
          const host = createFakeHost({ ...runOrOptions, refusesInvalidIds: true });
          host.load(bundle);
          failures.push(...hazardHookProblems(host, bundle, operations));
          failures.push(...additionTermsHookProblems(host, bundle, operations));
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
    if (testCase.operation === 'crafting') {
      const problems = recipeProblems(bundle, actual as CraftingRecipes);
      failures.push(...problems.map((problem) => `${bundle.manifest.id} / ${testCase.name}: ${problem}`));
    }
    if (testCase.operation === 'hazard') {
      const problems = hazardAnswerErrors(bundle.pack.hazards, actual as HazardAnswer);
      failures.push(...problems.map((problem) => `${bundle.manifest.id} / ${testCase.name}: ${problem}`));
    }
    if (testCase.operation === 'additionTerms') {
      const { kind, entries } = testCase.input as AdditionTermsRequest;
      const declared = bundle.pack.additionKinds?.find(({ id }) => id === kind);
      const problems = additionTermsErrors(declared, entries, actual as AdditionTerms);
      failures.push(...problems.map((problem) => `${bundle.manifest.id} / ${testCase.name}: ${problem}`));
    }
    if (testCase.operation === 'holding') {
      const problems = holdingAnswerErrors(bundle.pack.holding, actual as HoldingAnswer);
      failures.push(...problems.map((problem) => `${bundle.manifest.id} / ${testCase.name}: ${problem}`));
    }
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

function hazardHookProblems(host: FakeHost, bundle: PluginBundle, operations: ReadonlySet<string>): string[] {
  const { id } = bundle.manifest;
  if (!host.hasHook(id, 'hazard')) {
    return [];
  }
  if (!bundle.pack.hazards) {
    return [
      `${id}: the plugin has the hook hazard, which the app never calls without hazards in the pack. Declare pack.hazards.`,
    ];
  }
  return operations.has('hazard') ? [] : [`${id}: the pack declares hazards, so add a golden case of hazard.`];
}

function additionTermsHookProblems(host: FakeHost, bundle: PluginBundle, operations: ReadonlySet<string>): string[] {
  const { id } = bundle.manifest;
  const withTerms = (bundle.pack.additionKinds ?? []).filter(({ terms }) => terms);
  if (!host.hasHook(id, 'additionTerms')) {
    return withTerms.map(
      (kind) => `${id}: the addition kind '${kind.id}' has terms, but the plugin has no hook additionTerms. Add it.`,
    );
  }
  if (withTerms.length === 0) {
    return [
      `${id}: the plugin has the hook additionTerms, which the app never calls without a kind with terms. Set terms on a kind.`,
    ];
  }
  return operations.has('additionTerms')
    ? []
    : [`${id}: an addition kind has terms, so add a golden case of additionTerms.`];
}

function recipeProblems({ pack }: PluginBundle, recipes: CraftingRecipes): string[] {
  const { crafting } = pack;
  if (!crafting) {
    return Object.keys(recipes).length > 0
      ? ['the hook answers recipes, but the app asks none without crafting in the pack. Declare pack.crafting.']
      : [];
  }
  return Object.entries(recipes)
    .filter(([, { cost }]) => !crafting.currencies.some(({ key }) => key === cost.currency))
    .map(
      ([entry, { cost }]) =>
        `the recipe of "${entry}" costs "${cost.currency}", which is no key of crafting.currencies. Add it there.`,
    );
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
