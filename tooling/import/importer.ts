import type { ImportApi } from './import-api.ts';
import type { Language } from './language.ts';
import type { PrototypeSource } from './prototype-source.ts';
import type { WikiSource } from './wiki-source.ts';

export type ImportReport = {
  created: string[];
  updated: string[];
  unchanged: number;
  reordered: number;
  missing: string[];
  skipped: string[];
  warnings: string[];
};

export type ImportedWorld = { id: string; exists: boolean; articleIds: ReadonlyMap<string, string> | null };

export type ImportedCampaign = {
  id: string;
  exists: boolean;
  worldName: string;
  statblockIds?: ReadonlyMap<string, string>;
};

export type ImportContext = {
  api: ImportApi;
  isDryRun: boolean;
  language: Language;
  worldName: string | null;
  wiki: WikiSource | null;
  prototype: PrototypeSource | null;
  worlds: Map<string, ImportedWorld>;
  campaigns: Map<string, ImportedCampaign>;
};

export type Importer = { name: string; run(context: ImportContext): Promise<ImportReport> };

export function emptyReport(): ImportReport {
  return { created: [], updated: [], unchanged: 0, reordered: 0, missing: [], skipped: [], warnings: [] };
}

export function mergeReports(reports: readonly ImportReport[]): ImportReport {
  return {
    created: reports.flatMap((report) => report.created),
    updated: reports.flatMap((report) => report.updated),
    unchanged: reports.reduce((sum, report) => sum + report.unchanged, 0),
    reordered: reports.reduce((sum, report) => sum + report.reordered, 0),
    missing: reports.flatMap((report) => report.missing),
    skipped: reports.flatMap((report) => report.skipped),
    warnings: reports.flatMap((report) => report.warnings),
  };
}

export function formatReport(name: string, report: ImportReport): string {
  const counts = [
    `${report.created.length} created`,
    `${report.updated.length} updated`,
    `${report.unchanged} unchanged`,
    ...(report.reordered > 0 ? [`${report.reordered} reordered`] : []),
  ].join(', ');
  const sections = [
    ['created', report.created],
    ['updated', report.updated],
    ['missing in the source, kept', report.missing],
    ['skipped', report.skipped],
    ['warning', report.warnings],
  ] as const;

  return [
    `${name}: ${counts}`,
    ...sections.flatMap(([label, lines]) => lines.map((line) => `  ${label}: ${line}`)),
  ].join('\n');
}
