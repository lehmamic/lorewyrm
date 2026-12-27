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

export function matchesTags(
  entry: Pick<Entry, 'tags'>,
  { tags, anyTags }: Pick<EntryFilter, 'tags' | 'anyTags'>,
): boolean {
  return (
    (!tags || tags.every((tag) => entry.tags?.includes(tag))) &&
    (!anyTags || anyTags.some((tag) => entry.tags?.includes(tag)))
  );
}

export function matchesFilter(entry: Entry, filter: EntryFilter | undefined): boolean {
  const { types, tags, anyTags, ids, exceptIds } = filter ?? {};
  return (
    (!types || types.includes(entry.type)) &&
    matchesTags(entry, { tags, anyTags }) &&
    (!ids || ids.includes(entry.id)) &&
    !exceptIds?.includes(entry.id)
  );
}

type Contribution = { grants: Grant[]; choices: OpenChoice[] };

export type ProgressionPoint = { track: string; at: number };

type Stepped<T> = { item: T; step?: ProgressionPoint };

type SteppedContribution = { grants: Stepped<Grant>[]; choices: Stepped<OpenChoice>[] };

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

function contributionOf(entry: Entry, character: CharacterDraft): SteppedContribution {
  const { progression } = entry;
  const progress = progression ? trackValue(progression.track, character) : (character.level ?? 1);
  const steps = progression
    ? progression.steps
        .filter((step) => step.at <= progress)
        .map((step) => ({ ...step, point: { track: progression.track, at: step.at } }))
    : [];
  const stepped = <T>(items: readonly T[] = [], step?: ProgressionPoint): Stepped<T>[] =>
    items.map((item) => ({ item, step }));
  const grants = [...stepped(entry.grants), ...steps.flatMap((step) => stepped(step.grants, step.point))];
  const choiceGrants = (from: readonly Stepped<Grant>[]) =>
    from.flatMap(({ item, step }) => (item.type === 'choice' ? [{ item: item.choice, step }] : []));
  const choices: Stepped<OpenChoice>[] = [];
  const pending: Stepped<Choice>[] = [
    ...stepped((entry.choices ?? []).filter((choice) => (choice.level ?? 0) <= progress)),
    ...steps.flatMap((step) => stepped(step.choices, step.point)),
    ...choiceGrants(grants),
  ];

  for (let next = pending.shift(); next; next = pending.shift()) {
    const { item: choice, step } = next;
    const key = choiceKey(entry.id, choice.id);
    if (choices.some((open) => open.item.key === key)) {
      continue;
    }
    choices.push({ item: { key, choice }, step });
    const chosen = chosenOptions(choice, character.choices[key]);
    const added = chosen.flatMap((option) => stepped(option.grants, step));
    grants.push(...added);
    pending.push(...choiceGrants(added));
  }
  return { grants, choices };
}

export function openChoices(character: CharacterDraft, find: FindEntry): OpenChoice[] {
  return [...new Set(ownedEntries(character.entries).map(({ id }) => id))].flatMap((id) => {
    const entry = find(id);
    return entry ? contributionOf(entry, character).choices.map(({ item }) => item) : [];
  });
}

export type EntryOrigin = {
  from: string;
  root: string;
  role?: string;
  step?: ProgressionPoint;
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
    const { grants, choices }: SteppedContribution = entry
      ? contributionOf(entry, character)
      : { grants: [], choices: [] };
    found.set(id, {
      id,
      entry,
      sources: [source],
      grants: grants.map(({ item }) => item),
      choices: choices.map(({ item }) => item),
    });
    const { root } = source;
    const originOf = (from: string, role: string | undefined, step: ProgressionPoint | undefined): EntryOrigin => ({
      from,
      root,
      role,
      ...(step && { step }),
    });
    pending.push(
      ...grants.flatMap(({ item: grant, step }) =>
        grant.type === 'entry' ? [{ id: grant.entry, source: originOf(id, grant.as, step) }] : [],
      ),
      ...choices.flatMap(({ item: { key, choice }, step }) =>
        (character.choices[key]?.entries ?? []).map((picked) => ({
          id: picked,
          source: originOf(key, choice.type === 'pick' ? choice.grantAs : undefined, step),
        })),
      ),
    );
  }
  return [...found.values()];
}

export function characterEntryIds(character: CharacterDraft, find: FindEntry): string[] {
  return traceEntries(character, find).map(({ id }) => id);
}
