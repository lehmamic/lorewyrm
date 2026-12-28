import {
  type GoldenCase,
  layoutSectionIds,
  type PluginOperation,
  type PluginPack,
  type SheetHeader,
} from '@lorewyrm/plugin-api';
import { createFakeHost, type GoldenOutcome, runGoldenCases } from '@lorewyrm/plugin-api/testing';

import { type InspectedPackage, textIn } from './inspected-package.ts';

export type OperationResult = {
  operation: PluginOperation;
  cases: { name: string; passed?: boolean; problem?: string }[];
};

export type PluginFunctions = {
  hasRun: boolean;
  operations: OperationResult[];
  tabs: { label: string; sections: { label: string; headerPlace?: string; fields: string[] }[] }[];
  workflows: { label: string; kind: string; steps: { label: string; kind: string }[] }[];
  values: { key: string; label: string; range: string; initial?: number }[];
  statblockFields: { label: string; widget: string }[];
};

function firstDifference(expected: unknown, actual: unknown, path = ''): string | undefined {
  const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object';
  if (!isObject(expected) || !isObject(actual)) {
    return expected === actual
      ? undefined
      : `${path || 'result'}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`;
  }
  for (const key of new Set([...Object.keys(expected), ...Object.keys(actual)])) {
    const difference = firstDifference(expected[key], actual[key], path ? `${path}.${key}` : key);
    if (difference) {
      return difference;
    }
  }
  return undefined;
}

function runCases(plugin: NonNullable<InspectedPackage['plugin']>): GoldenOutcome[] | string {
  if (!plugin.bundle) {
    return 'not run, the plugin could not be built';
  }
  try {
    const host = createFakeHost({ compendium: plugin.compendium });
    host.load(plugin.bundle);
    return runGoldenCases(plugin.bundle, plugin.golden, host);
  } catch (error) {
    return (error as Error).message;
  }
}

function operationResults(golden: GoldenCase[], outcomes: GoldenOutcome[] | string): OperationResult[] {
  const cases = golden.map((testCase, index) => {
    const { operation, name } = testCase;
    if (typeof outcomes === 'string') {
      return { operation, name, problem: outcomes };
    }
    const { passed, expected, actual } = outcomes[index]!;
    return { operation, name, passed, problem: passed ? undefined : firstDifference(expected, actual) };
  });
  return [...Map.groupBy(cases, ({ operation }) => operation)].map(([operation, items]) => ({
    operation,
    cases: items.map(({ name, passed, problem }) => ({ name, passed, problem })),
  }));
}

function headerPlace(header: SheetHeader | undefined, sectionId: string): string | undefined {
  const { layout, ...places }: SheetHeader = header ?? {};
  const place = Object.entries(places).find(([, placed]) => [placed].flat().includes(sectionId))?.[0];
  return place ?? (layout && layoutSectionIds(layout).includes(sectionId) ? 'layout' : undefined);
}

function sheetTabs({ sheet }: PluginPack): PluginFunctions['tabs'] {
  const sections = sheet?.sections ?? [];
  const onSheet = sections.filter(({ area }) => area !== 'preview');
  const groups = [
    { label: 'Always visible', shown: onSheet.filter(({ tab }) => tab === undefined) },
    ...(sheet?.tabs ?? []).map(({ id, label }) => ({
      label: textIn(label),
      shown: onSheet.filter(({ tab }) => tab === id),
    })),
    { label: 'Only beside the steps of a workflow', shown: sections.filter(({ area }) => area === 'preview') },
  ];
  return groups
    .map(({ label, shown }) => ({
      label,
      sections: shown.map((section) => ({
        label: textIn(section.label),
        headerPlace: headerPlace(sheet?.header, section.id),
        fields: section.fields.map((field) => `${textIn(field.label) || field.id} (${field.widget})`),
      })),
    }))
    .filter((tab) => tab.sections.length > 0);
}

export function describeFunctions(plugin: NonNullable<InspectedPackage['plugin']>): PluginFunctions {
  const { pack, golden } = plugin;
  const outcomes = runCases(plugin);
  return {
    hasRun: typeof outcomes !== 'string',
    operations: operationResults(golden, outcomes),
    tabs: sheetTabs(pack),
    workflows: (pack.workflows ?? []).map(({ label, kind, steps }) => ({
      label: textIn(label),
      kind: kind ?? 'custom',
      steps: steps.map((step) => ({ label: textIn(step.label), kind: step.kind })),
    })),
    values: Object.entries(pack.values ?? {}).map(([key, { label, min, max, default: initial }]) => ({
      key,
      label: textIn(label),
      range: min === undefined && max === undefined ? '' : `${min ?? '…'} to ${max ?? '…'}`,
      initial,
    })),
    statblockFields: (pack.statblock?.fields ?? []).map(({ label, widget }) => ({ label: textIn(label), widget })),
  };
}
