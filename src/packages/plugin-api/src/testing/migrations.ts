import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { matchesFilter } from '../entry-filter.ts';
import { answeredOfferFilters, knownOfferFilters, type OfferFilters } from '../offered-entries.ts';
import { meetsPrerequisite } from '../prerequisites.ts';
import { type ReplacedIds, withoutReplacedIds } from '../replaced-ids.ts';
import type { PluginBundle } from '../v1/contract.ts';
import type {
  CharacterDraft,
  Entry,
  EntryFilter,
  MigrateRequest,
  OfferedEntries,
  PluginOperation,
  StepIssue,
  StepOptions,
  StepRequest,
} from '../v1/schema-types.ts';
import { createFakeHost } from './fake-host.ts';

export type CharacterSnapshot = { version: string; name: string; character: CharacterDraft };

export type MigratedSnapshot = CharacterSnapshot & { migrated: CharacterDraft };

export type MigrationOptions = {
  compendium?: readonly Entry[];
  call?: (operation: PluginOperation, input: unknown) => unknown;
  schemaErrors?: (definition: 'CharacterDraft' | 'StepIssues' | 'DerivedStats', data: unknown) => string[];
};

export type MigrationResult = { failures: string[]; migrated: MigratedSnapshot[] };

const releaseVersion = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

function compareVersions(left: string, right: string): number {
  const numbers = (version: string) => version.split(/[-+]/)[0]!.split('.').map(Number);
  const [first, second] = [numbers(left), numbers(right)];
  const index = first.findIndex((number, position) => number !== second[position]);
  return index < 0 ? 0 : first[index]! - second[index]!;
}

function compareNames(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function readCharacter(path: string): CharacterDraft {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as CharacterDraft;
  } catch (error) {
    throw new Error(`${path} is no valid JSON (${messageOf(error)}).`, { cause: error });
  }
}

export function readCharacterSnapshots(directory: string): CharacterSnapshot[] {
  const root = join(directory, 'migrations', 'fixtures');
  if (!existsSync(root)) {
    return [];
  }
  const versions = readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  const releases = versions.filter((version) => releaseVersion.test(version)).sort(compareVersions);
  const others = versions.filter((version) => !releaseVersion.test(version)).sort(compareNames);
  return [...releases, ...others].flatMap((version) =>
    readdirSync(join(root, version))
      .filter((file) => file.endsWith('.json'))
      .sort(compareNames)
      .map((file) => ({
        version,
        name: file.slice(0, -'.json'.length),
        character: readCharacter(join(root, version, file)),
      })),
  );
}

function replacedIdsOf(entries: readonly Entry[]): ReplacedIds {
  const existing = new Set<string>(entries.map(({ id }) => id));
  return new Map(
    entries.flatMap(({ id, replaces = [] }) =>
      replaces.filter((replaced) => !existing.has(replaced)).map((replaced) => [replaced, id] as const),
    ),
  );
}

export function verifyPluginMigrations(
  bundle: PluginBundle,
  snapshots: CharacterSnapshot[],
  options: MigrationOptions = {},
): MigrationResult {
  const { manifest, pack } = bundle;
  const replacedIds = replacedIdsOf([...pack.entries, ...(options.compendium ?? [])]);
  const entries = new Map<string, Entry>(
    [...pack.entries, ...(options.compendium ?? [])].map((entry) => [entry.id, entry]),
  );
  const call = options.call ?? callOnFakeHost(bundle, options.compendium);
  const schemaErrors = options.schemaErrors ?? (() => []);

  function requireSchema(definition: Parameters<typeof schemaErrors>[0], data: unknown, subject: string) {
    const errors = schemaErrors(definition, data);
    if (errors.length > 0) {
      throw new Error(`${subject} does not match the schema ${definition}: ${errors.join('; ')}`);
    }
  }

  function migrate({ version, character: stored }: CharacterSnapshot): CharacterDraft {
    if (!releaseVersion.test(version)) {
      throw new Error('the folder must be named like a release version (x.y.z).');
    }
    const age = compareVersions(version, manifest.version);
    if (age > 0) {
      throw new Error(`the snapshot is newer than the plugin (${manifest.version}).`);
    }
    requireSchema('CharacterDraft', stored, 'the snapshot');
    if (stored.systemId !== manifest.id) {
      throw new Error(`the snapshot belongs to ${stored.systemId}.`);
    }
    const character = withoutReplacedIds(stored, replacedIds) as CharacterDraft;
    if (age === 0) {
      return character;
    }
    const { additions, ...choices } = character;
    const request: MigrateRequest = { character: choices, fromVersion: version };
    const answer = call('migrate', request) as CharacterDraft;
    requireSchema('CharacterDraft', answer, 'the migrated character');
    const migrated = { ...answer };
    delete migrated.additions;
    return additions ? { ...migrated, additions } : migrated;
  }

  // Every entry counts as open here
  function withOffered(request: StepRequest): StepRequest {
    if (!manifest.offeredEntries) {
      return request;
    }
    const offered = (filters: OfferFilters): OfferedEntries =>
      Object.fromEntries(
        [...filters].map(([key, from]) => [
          key,
          [...entries.values()]
            .filter((entry) => matchesFilter(entry, withoutReplacedIds(from, replacedIds) as EntryFilter))
            .map(({ id }) => id)
            .sort(),
        ]),
      );
    const known = knownOfferFilters(pack, request, (id) => entries.get(replacedIds.get(id) ?? id) ?? null);
    const first = { ...request, offered: offered(known) };
    const answered = answeredOfferFilters(known, call('options', first) as StepOptions);
    return answered ? { ...request, offered: offered(answered) } : first;
  }

  function stepProblems(character: CharacterDraft): string[] {
    const steps = (pack.workflows ?? [])
      .filter(({ kind, when }) => kind === 'create' && (!when || meetsPrerequisite(when, character)))
      .flatMap((workflow) =>
        workflow.steps
          .filter(({ when }) => !when || meetsPrerequisite(when, character))
          .map((step) => ({ workflow: workflow.id, step: step.id })),
      );
    // Why: the server checks a finished character with what it has, so that a plugin can spare a gap.
    const kept = { choices: character.choices, entries: character.entries.map(({ id }) => id) };
    return steps.flatMap(({ workflow, step }) =>
      problemsOf(() => {
        const issues = call('validateStep', withOffered({ workflow, step, character, kept })) as StepIssue[];
        requireSchema('StepIssues', issues, 'the result');
        return issues.map(({ code, choice, message }) => `${code}${choice ? ` at ${choice}` : ''} (${message})`);
      }).map((problem) => `validateStep ${workflow}/${step}: ${problem}`),
    );
  }

  function statProblems(character: CharacterDraft): string[] {
    return problemsOf(() => {
      requireSchema('DerivedStats', call('deriveStats', character), 'the result');
      return [];
    }).map((problem) => `deriveStats: ${problem}`);
  }

  const failures: string[] = [];
  const migrated: MigratedSnapshot[] = [];
  for (const snapshot of snapshots) {
    const problems = problemsOf(() => {
      const character = migrate(snapshot);
      const found = [...stepProblems(character), ...statProblems(character)];
      if (found.length === 0) {
        migrated.push({ ...snapshot, migrated: character });
      }
      return found;
    });
    failures.push(...problems.map((problem) => `${manifest.id} / ${snapshot.version}/${snapshot.name}: ${problem}`));
  }
  return { failures, migrated };
}

function problemsOf(check: () => string[]): string[] {
  try {
    return check();
  } catch (error) {
    return [messageOf(error)];
  }
}

function callOnFakeHost(bundle: PluginBundle, compendium?: readonly Entry[]): NonNullable<MigrationOptions['call']> {
  const host = createFakeHost({ compendium, refusesInvalidIds: true });
  host.load(bundle);
  return (operation, input) => host.call(bundle.manifest.id, operation, input);
}
