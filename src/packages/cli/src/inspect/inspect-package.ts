import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { comparePackages, type PackageComparison } from './compare-packages.ts';
import { compareWithReference, readReference, type ReferenceComparison } from './compare-reference.ts';
import { findGaps, type Gap, gapTitles } from './gaps.ts';
import { entriesOf, type InspectedPackage, isPluginKnown, PackageKind } from './inspected-package.ts';
import { compareWithInstalled, installedTarget } from './installed-package.ts';
import { describeFunctions, type PluginFunctions } from './plugin-functions.ts';
import { readPackage } from './read-package.ts';
import { indexEntries, relationsOf } from './relations.ts';
import { countOf, holdsBookContent, renderReport, type Report } from './report/render-report.ts';

export type InspectOptions = { with?: string[]; reference?: string; compare?: string; output?: string };

export async function inspectPackage(path: string, options: InspectOptions = {}): Promise<string> {
  const reference = options.reference === undefined ? undefined : readReference(resolve(options.reference));
  const inspected = await readPackage(path, { withCode: true });
  const context = [];
  for (const other of options.with ?? []) {
    context.push(await readPackage(resolve(other)));
  }

  const index = indexEntries([...context.flatMap(entriesOf), ...entriesOf(inspected)]);
  const relations = relationsOf(index);
  const isKnown = isPluginKnown(inspected, context);
  const report: Report = {
    inspected,
    context,
    isPluginKnown: isKnown,
    index,
    relations,
    gaps: findGaps(inspected, { index, relations, isPluginKnown: isKnown }),
    functions: inspected.plugin && describeFunctions(inspected.plugin),
    reference: reference && compareWithReference(inspected, reference, { index, relations }),
    comparison: options.compare === undefined ? undefined : await compare(inspected, options.compare),
  };

  const file = options.output === undefined ? temporaryReport(inspected) : resolve(options.output);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, renderReport(report));
  return [...summary(report), `Report: ${file}`].join('\n');
}

function temporaryReport({ id, version }: InspectedPackage): string {
  return join(mkdtempSync(join(tmpdir(), 'lorewyrm-report-')), `${id}-${version}.html`);
}

async function compare(inspected: InspectedPackage, other: string): Promise<PackageComparison> {
  const installed = installedTarget(other);
  if (installed) {
    const { before, after, label, notes } = await compareWithInstalled(inspected, installed);
    return comparePackages(before, after, label, notes);
  }
  const base = await readPackage(resolve(other));
  return comparePackages(base, inspected, `${base.id} ${base.version}`);
}

function summary(report: Report): string[] {
  const { inspected, gaps, functions, reference, comparison } = report;
  const types = [...Map.groupBy(entriesOf(inspected), (entry) => entry.type)].sort(([left], [right]) =>
    left.localeCompare(right),
  );
  const width = Math.max(0, ...types.map(([type]) => type.length));
  const kind = inspected.kind === PackageKind.Plugin ? 'plugin' : 'content pack';
  return [
    `${kind} ${inspected.id} ${inspected.version}: ${countOf(entriesOf(inspected).length, 'entry', 'entries')}`,
    ...types.map(([type, entries]) => `  ${type.padEnd(width)}  ${entries.length}`),
    ...gapLines(gaps),
    ...functionLines(functions),
    ...referenceLines(reference),
    ...comparisonLines(comparison),
    ...(holdsBookContent(report) ? ['Warning: the report holds content of a book. Do not publish it.'] : []),
  ];
}

function gapLines(gaps: Gap[]): string[] {
  const line = (title: string, items: Gap[]) =>
    items.length === 0
      ? []
      : [
          `${title}: ${[...Map.groupBy(items, (gap) => gap.kind)]
            .map(([kind, group]) => `${group.length} × ${gapTitles[kind].toLowerCase()}`)
            .join(', ')}`,
        ];
  const errors = gaps.filter((gap) => !gap.isHint);
  return [
    ...(errors.length === 0 ? ['Gaps: none'] : line('Gaps', errors)),
    ...line(
      'Hints',
      gaps.filter((gap) => gap.isHint),
    ),
  ];
}

function functionLines(functions: PluginFunctions | undefined): string[] {
  if (!functions) {
    return [];
  }
  const cases = functions.operations.flatMap((operation) => operation.cases);
  const failed = cases.filter((item) => item.passed === false).length;
  return [`Golden cases: ${cases.length}, ${functions.hasRun ? `${failed} failed` : 'not run'}`];
}

function referenceLines(reference: ReferenceComparison | undefined): string[] {
  return (reference?.lists ?? []).map(
    ({ key, type, expected, found, missing, otherLevel, choices, additional }) =>
      `Reference ${key}: ${found} of ${expected} found, ${missing.length} missing${type ? '' : ' (no such type)'}` +
      (otherLevel.length > 0 ? `, ${otherLevel.length} at another level` : '') +
      (choices.length > 0 ? `, ${choices.length} as a choice, to check` : '') +
      `, ${additional.length} additional`,
  );
}

function comparisonLines(comparison: PackageComparison | undefined): string[] {
  if (!comparison) {
    return [];
  }
  const { base, added, removed, changed, unchanged, notes } = comparison;
  return [
    `Compared with ${base.label}: ${added.length} new, ${removed.length} removed, ${changed.length} changed, ${unchanged} unchanged`,
    ...notes.map((note) => `  ${note}`),
  ];
}
