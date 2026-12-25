import { choiceKey } from './helpers.ts';
import type {
  CharacterDraft,
  CharacterEntry,
  Choice,
  ChoiceOption,
  ChoiceSelection,
  Entry,
  EntryFilter,
  Grant,
} from './v1/schema-types.ts';

export type OpenChoice = { key: string; choice: Choice };

export type FindEntry = (id: string) => Entry | null;

export function matchesFilter(entry: Entry, filter: EntryFilter | undefined): boolean {
  const { types, tags, anyTags, ids, exceptIds } = filter ?? {};
  return (
    (!types || types.includes(entry.type)) &&
    (!tags || tags.every((tag) => entry.tags?.includes(tag))) &&
    (!anyTags || anyTags.some((tag) => entry.tags?.includes(tag))) &&
    (!ids || ids.includes(entry.id)) &&
    !exceptIds?.includes(entry.id)
  );
}

type Contribution = { grants: Grant[]; choices: OpenChoice[] };

function trackValue(track: string, character: CharacterDraft): number {
  return track === 'level' ? (character.level ?? 1) : (character.values[track] ?? 0);
}

export function fixedOptions(choice: Choice): ChoiceOption[] {
  return choice.type === 'pick'
    ? (choice.options ?? [])
    : choice.type === 'table'
      ? choice.rows.map((row) => row.result)
      : [];
}

export function chosenOptions(choice: Choice, selection: ChoiceSelection | undefined): ChoiceOption[] {
  const offered = fixedOptions(choice);
  const chosen = selection?.options ?? [];
  return offered.filter((option, index) => chosen.includes(option.id) && offered.indexOf(option) === index);
}

function contributionOf(entry: Entry, character: CharacterDraft): Contribution {
  const progress = entry.progression ? trackValue(entry.progression.track, character) : (character.level ?? 1);
  const steps = (entry.progression?.steps ?? []).filter((step) => step.at <= progress);
  const grants = [...(entry.grants ?? []), ...steps.flatMap((step) => step.grants ?? [])];
  const choices: OpenChoice[] = [];
  const pending = [
    ...(entry.choices ?? []).filter((choice) => (choice.level ?? 0) <= progress),
    ...steps.flatMap((step) => step.choices ?? []),
    ...grants.flatMap((grant) => (grant.type === 'choice' ? [grant.choice] : [])),
  ];

  for (let choice = pending.shift(); choice; choice = pending.shift()) {
    const key = choiceKey(entry.id, choice.id);
    if (choices.some((open) => open.key === key)) {
      continue;
    }
    choices.push({ key, choice });
    for (const grant of chosenOptions(choice, character.choices[key]).flatMap((option) => option.grants ?? [])) {
      grants.push(grant);
      if (grant.type === 'choice') {
        pending.push(grant.choice);
      }
    }
  }
  return { grants, choices };
}

export function openChoices(character: CharacterDraft, find: FindEntry): OpenChoice[] {
  return [...new Set(ownedEntries(character.entries).map(({ id }) => id))].flatMap((id) => {
    const entry = find(id);
    return entry ? contributionOf(entry, character).choices : [];
  });
}

export type EntryOrigin = {
  from: string;
  root: string;
  role?: string;
};

export type TracedEntry = { id: string; entry: Entry | null; sources: EntryOrigin[] } & Contribution;

export const ownedSource = 'owned';

export const addedSource = 'added';

function ownedEntries(entries: readonly CharacterEntry[]): CharacterEntry[] {
  return entries.flatMap((entry) => [entry, ...ownedEntries(entry.children ?? [])]);
}

export function traceEntries(character: CharacterDraft, find: FindEntry): TracedEntry[] {
  const found = new Map<string, TracedEntry>();
  const pending: { id: string; source: EntryOrigin }[] = [
    ...ownedEntries(character.entries).map(({ id, as: role }) => ({
      id,
      source: { from: ownedSource, root: id, role },
    })),
    ...ownedEntries(character.additions ?? []).map(({ id, as: role }) => ({
      id,
      source: { from: addedSource, root: id, role },
    })),
    ...Object.entries(character.choices)
      .filter(([key]) => !key.includes(':'))
      .flatMap(([key, selection]) => (selection.entries ?? []).map((id) => ({ id, source: { from: key, root: key } }))),
  ];

  for (let next = pending.shift(); next; next = pending.shift()) {
    const { id, source } = next;
    const known = found.get(id);
    if (known) {
      known.sources.push(source);
      continue;
    }
    const entry = find(id);
    const { grants, choices } = entry ? contributionOf(entry, character) : { grants: [], choices: [] };
    found.set(id, { id, entry, sources: [source], grants, choices });
    const { root } = source;
    pending.push(
      ...grants.flatMap((grant) =>
        grant.type === 'entry' ? [{ id: grant.entry, source: { from: id, root, role: grant.as } }] : [],
      ),
      ...choices.flatMap(({ key, choice }) =>
        (character.choices[key]?.entries ?? []).map((picked) => ({
          id: picked,
          source: { from: key, root, role: choice.type === 'pick' ? choice.grantAs : undefined },
        })),
      ),
    );
  }
  return [...found.values()];
}

export function characterEntryIds(character: CharacterDraft, find: FindEntry): string[] {
  return traceEntries(character, find).map(({ id }) => id);
}
