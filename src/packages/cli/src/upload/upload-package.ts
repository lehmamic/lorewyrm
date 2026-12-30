import { connectionProblem } from '../connection-problem.ts';
import { lostTagWarnings, omitProblems, overviewLines } from '../pack/overview-lines.ts';
import type { PackOverview } from '../pack/pack-overview.ts';
import { accessTokenSource } from '../sign-in/access-token.ts';
import { hasRealmRole } from '../sign-in/realm-roles.ts';
import { strictFailure } from '../strict-failure.ts';
import { hasMigrationFailures, migrationLines, type MigrationResult } from './migration-result.ts';
import { megabytes, packageArchive } from './package-archive.ts';
import { type UploadTarget, uploadTarget } from './upload-target.ts';

export type UploadOutcome = { ok: boolean; message: string };

type RuleConflict = {
  entryId: string;
  name: string;
  shownSource: string;
  shownUrl: string;
  replacedSource: string;
  replacedUrl: string;
};

type ContentPackResult = {
  packId: string;
  version: string;
  status: string;
  added: number;
  changed: number;
  unchanged: number;
  removed: number;
  sectionsChanged?: number;
  sectionsRemoved?: number;
  extendedIds?: string[];
  ruleConflicts?: RuleConflict[];
  overview?: PackOverview;
};

type PackageResult = {
  kind: string;
  id: string;
  version: string;
  status: string;
  warnings?: string[];
  details?: {
    goldenCases?: number;
    contentPacks?: ContentPackResult[];
    migration?: MigrationResult;
    installedPacks?: PackOverview[];
  };
};

export type UploadOptions = { isDryRun?: boolean; withIds?: boolean; isStrict?: boolean };

const shownExtendedIds = 10;
const shownConflictingEntries = 10;

const uploadRoles = ['administrator', 'package-publisher'];
const uploadRoleNames = uploadRoles.map((role) => `"${role}"`).join(' or ');

export function mayUpload(accessToken: string): boolean {
  return hasRealmRole(accessToken, uploadRoles);
}

export async function uploadArchive(
  apiUrl: string,
  accessToken: string,
  archive: Uint8Array<ArrayBuffer>,
  { isDryRun = false, withIds = false, isStrict = false }: UploadOptions = {},
): Promise<UploadOutcome> {
  const address = new URL('/admin/packages', apiUrl);
  if (isDryRun) {
    address.searchParams.set('dryRun', 'true');
  }

  let response: Response;
  try {
    response = await fetch(address, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/zip' },
      body: archive,
      redirect: 'error',
    });
  } catch (error) {
    return {
      ok: false,
      message: `The connection to ${apiUrl} failed (${connectionProblem(error)}). ${
        isDryRun
          ? 'A dry run writes nothing, run the command again.'
          : 'If the upload had already arrived, the import goes on: run the command again later, it should report "unchanged".'
      }`,
    };
  }

  const body = await response.text();
  if (response.ok) {
    const result = json<PackageResult>(body);
    return result?.kind && result.status
      ? packageOutcome(result, { isDryRun, withIds, isStrict })
      : { ok: false, message: `${apiUrl} did not answer like the package endpoint. Is the server up to date?` };
  }
  return { ok: false, message: failureMessage(response.status, body, isDryRun) };
}

function packageOutcome(
  result: PackageResult,
  { isDryRun, withIds, isStrict }: Required<UploadOptions>,
): UploadOutcome {
  const { kind, status, details } = result;
  const migration = details?.migration;
  const isServerTooOldForTrial = isDryRun && kind === 'plugin' && !migration && status !== 'unchanged';
  const warnings = warningsOf(result);
  const conflicts = (details?.contentPacks ?? []).filter(({ ruleConflicts = [] }) => ruleConflicts.length > 0);
  const failures = isStrict ? warnings.length + conflicts.length : 0;
  return {
    ok: !isServerTooOldForTrial && !(migration && hasMigrationFailures(migration)) && failures === 0,
    message: [
      ...resultLines(result, withIds),
      ...warnings,
      ...(isServerTooOldForTrial
        ? ['The server is too old for a trial migration, so nothing says whether stored characters can be migrated.']
        : []),
      ...(failures > 0
        ? [strictFailure(failures), ...(isDryRun ? [] : ['The package was uploaded all the same.'])]
        : []),
      ...(isDryRun ? ['Dry run: nothing was written.'] : []),
    ].join('\n'),
  };
}

function overviewsOf({ details }: PackageResult): PackOverview[] {
  return [
    ...(details?.contentPacks ?? []).flatMap(({ overview }) => (overview ? [overview] : [])),
    ...(details?.installedPacks ?? []),
  ];
}

function warningsOf(result: PackageResult): string[] {
  return [
    ...(result.warnings ?? []).map((warning) => `Warning: ${warning}`),
    ...overviewsOf(result).flatMap((overview) => [
      ...omitProblems(overview).map((problem) => `Warning: ${overview.packId}: ${problem}`),
      ...lostTagWarnings(overview),
    ]),
  ];
}

function resultLines(result: PackageResult, withIds: boolean): string[] {
  const { kind, id, version, status, details } = result;
  const packs = (details?.contentPacks ?? []).map(contentPackMessage);
  const lines =
    kind === 'plugin'
      ? [
          `plugin ${id} ${version}: ${status} (${details?.goldenCases ?? 0} golden cases passed)`,
          ...packs.map((pack) => `- ${pack}`),
        ]
      : packs.length > 0
        ? packs
        : [`content pack ${id} ${version}: ${status}`];
  return [
    ...lines,
    ...overviewsOf(result).flatMap((overview) => overviewLines(overview, withIds)),
    ...(details?.migration ? migrationLines(details.migration) : []),
  ];
}

function contentPackMessage(result: ContentPackResult): string {
  const { packId, version, status, added, changed, unchanged, removed } = result;
  return `content pack ${packId} ${version}: ${status} (${added} added, ${changed} changed, ${unchanged} unchanged, ${removed} removed${sectionCounts(result)})${extendedEntries(result)}${ruleConflictList(result)}`;
}

function sectionCounts({ sectionsChanged, sectionsRemoved }: ContentPackResult): string {
  return sectionsChanged === undefined || sectionsRemoved === undefined
    ? ''
    : `; book sections: ${sectionsChanged} changed, ${sectionsRemoved} removed`;
}

function extendedEntries({ extendedIds = [] }: ContentPackResult): string {
  if (extendedIds.length === 0) {
    return '';
  }
  const shown = extendedIds.slice(0, shownExtendedIds).join(', ');
  const hidden = extendedIds.length - shownExtendedIds;
  return `\n  Extends ${extendedIds.length} ${extendedIds.length === 1 ? 'entry' : 'entries'} of other packs: ${shown}${hidden > 0 ? ` and ${hidden} more` : ''}`;
}

function ruleConflictList({ ruleConflicts = [] }: ContentPackResult): string {
  if (ruleConflicts.length === 0) {
    return '';
  }
  const entryIds = [...new Set(ruleConflicts.map(({ entryId }) => entryId))];
  const shownIds = new Set(entryIds.slice(0, shownConflictingEntries));
  const hidden = entryIds.length - shownIds.size;
  return [
    `\n  Warning: other rules than another book in ${entryIds.length} ${entryIds.length === 1 ? 'entry' : 'entries'}:`,
    ...ruleConflicts
      .filter(({ entryId }) => shownIds.has(entryId))
      .flatMap(({ entryId, name, shownSource, shownUrl, replacedSource, replacedUrl }) => [
        `  - ${name} (${entryId}): ${shownSource} replaces ${replacedSource}`,
        `    ${shownSource}: ${shownUrl}`,
        `    ${replacedSource}: ${replacedUrl}`,
      ]),
    ...(hidden > 0 ? [`  and ${hidden} more`] : []),
  ].join('\n');
}

function failureMessage(status: number, body: string, isDryRun: boolean): string {
  const problem = json<{ detail?: string; problems?: string[] }>(body);
  switch (status) {
    case 401:
      return 'The server did not accept the sign-in (401).';
    case 403:
      return `Only accounts with the realm role ${uploadRoleNames} may upload packages (403).`;
    case 504:
    case 524:
      return isDryRun
        ? `The gateway stopped waiting (${status}). A dry run writes nothing, run the command again.`
        : `The gateway stopped waiting (${status}), but the import goes on. Run the command again later, it should report "unchanged".`;
    default:
      return [
        `The upload failed (${status}). ${problem?.detail ?? ''}`.trim(),
        ...(problem?.problems ?? []).map((item) => `- ${item}`),
        ...(status === 409 ? ['Raise the version and upload again.'] : []),
      ].join('\n');
  }
}

function json<T>(text: string): T | null {
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

async function send(
  { issuer, apiUrl }: UploadTarget,
  accessToken: string,
  archive: Uint8Array<ArrayBuffer>,
  options: UploadOptions = {},
): Promise<void> {
  requireUploadRole(accessToken, issuer);
  console.log(`${options.isDryRun ? 'Checking' : 'Uploading'} ${megabytes(archive.length)} MB on ${apiUrl} …`);
  const outcome = await uploadArchive(apiUrl, accessToken, archive, options);
  if (!outcome.ok) {
    throw new Error(outcome.message);
  }
  console.log(outcome.message);
}

function requireUploadRole(accessToken: string, issuer: string): void {
  if (!mayUpload(accessToken)) {
    throw new Error(`The account has no realm role ${uploadRoleNames} in ${issuer}.`);
  }
}

export async function uploadPackage(
  path: string,
  { target: targetName, ...options }: UploadOptions & { target: string },
  environment: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  const target = uploadTarget(targetName, environment);
  const archive = await packageArchive(path);
  await send(target, await accessTokenSource(target.issuer, environment)(), archive, options);
}

export async function signInForUploads(
  targetName: string,
  environment: NodeJS.ProcessEnv = process.env,
): Promise<(path: string) => Promise<void>> {
  const target = uploadTarget(targetName, environment);
  const accessToken = accessTokenSource(target.issuer, environment);
  requireUploadRole(await accessToken(), target.issuer);

  return async (path) => {
    const archive = await packageArchive(path);
    await send(target, await accessToken(), archive);
  };
}
