import type { FindEntry } from './entry-filter.ts';
import { asLaterEntry, currentIdOf, type EntryLevels, risingEntries, runningPicks } from './entry-levels.ts';
import { choiceKey } from './helpers.ts';
import { ownedEntries } from './owned-entries.ts';
import type { CharacterDraft, Choice, ChoiceOption, ChoiceSelection, Entry, Grant } from './v1/schema-types.ts';

export type OpenChoice = { key: string; choice: Choice };

type Contribution = { grants: Grant[]; choices: OpenChoice[] };

export type ProgressionPoint = { track: string; at: number };

type Stepped<T> = { item: T; step?: ProgressionPoint };

type SteppedContribution = { grants: Stepped<Grant>[]; choices: Stepped<OpenChoice>[] };

type Contributor = SteppedContribution & { level: number };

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

function contributionOf(entry: Entry, character: CharacterDraft, level: number): SteppedContribution {
  const { progression } = entry;
  const progress = progression && progression.track !== 'level' ? (character.values[progression.track] ?? 0) : level;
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

export type EntryOrigin = {
  from: string;
  root: string;
  role?: string;
  step?: ProgressionPoint;
};

export type TracedEntry = { id: string; entry: Entry | null; level: number; sources: EntryOrigin[] } & Contribution;

export const ownedSource = 'owned';

export const addedSource = 'added';

type Root = { id: string; source: EntryOrigin };

function rootsOf(character: CharacterDraft): Root[] {
  return [
    ...ownedEntries(character.entries).map(({ id, as: role }) => ({
      id,
      source: { from: ownedSource, root: id, role },
    })),
    ...ownedEntries(character.additions).map(({ id, as: role }) => ({
      id,
      source: { from: addedSource, root: id, role },
    })),
    ...Object.entries(character.choices)
      .filter(([key]) => !key.includes(':'))
      .flatMap(([key, selection]) => (selection.entries ?? []).map((id) => ({ id, source: { from: key, root: key } }))),
  ];
}

type GivenEntry = { id: string } & Omit<EntryOrigin, 'root'>;

function givenEntries(from: string, { grants, choices }: Contributor, character: CharacterDraft): GivenEntry[] {
  return [
    ...grants.flatMap(({ item: grant, step }) =>
      grant.type === 'entry' ? [{ id: grant.entry, from, role: grant.as, ...(step && { step }) }] : [],
    ),
    ...choices.flatMap(({ item: { key, choice }, step }) =>
      (character.choices[key]?.entries ?? []).map((id) => ({
        id,
        from: key,
        role: choice.type === 'pick' ? choice.grantAs : undefined,
        ...(step && { step }),
      })),
    ),
  ];
}

function contributorsOf(
  character: CharacterDraft,
  find: FindEntry,
  levels: EntryLevels | undefined,
): (id: string) => Contributor {
  const full = character.level ?? 1;
  const contributorAt = (entry: Entry | null, level: number): Contributor => ({
    level,
    ...(entry ? contributionOf(entry, character, level) : { grants: [], choices: [] }),
  });
  if (!levels) {
    return (id) => contributorAt(find(id), full);
  }

  const risingOf = risingEntries(character, find, levels);
  const reached = new Map<string, Contributor>();
  const pending = rootsOf(character).map(({ id }) => ({ id, level: full }));
  for (let next = pending.shift(); next; next = pending.shift()) {
    const rising = risingOf(next.id);
    const level = rising?.level ?? next.level;
    const current = currentIdOf(next.id, find);
    const known = reached.get(current);
    // What an entry gives only grows with its level, so the highest one is found once nothing rises any more
    if (known && known.level >= level) {
      continue;
    }
    const entry = rising?.level === 0 ? null : find(next.id);
    const contributor = contributorAt(entry && rising?.isFirst === false ? asLaterEntry(entry, levels) : entry, level);
    reached.set(current, contributor);
    pending.push(...givenEntries(next.id, contributor, character).map(({ id }) => ({ id, level })));
  }
  return (id) => reached.get(currentIdOf(id, find))!;
}

export function openChoices(character: CharacterDraft, find: FindEntry, levels?: EntryLevels): OpenChoice[] {
  const owned = [...new Set(ownedEntries(character.entries).map(({ id }) => id))];
  const known = new Set(owned.map((id) => currentIdOf(id, find)));
  const picked = levels ? runningPicks(character, levels).filter((id) => !known.has(currentIdOf(id, find))) : [];
  const contributorOf = contributorsOf(character, find, levels);
  return [...owned, ...picked].flatMap((id) => contributorOf(id).choices.map(({ item }) => item));
}

export function traceEntries(character: CharacterDraft, find: FindEntry, levels?: EntryLevels): TracedEntry[] {
  const contributorOf = contributorsOf(character, find, levels);
  const found = new Map<string, TracedEntry>();
  const pending = rootsOf(character);

  for (let next = pending.shift(); next; next = pending.shift()) {
    const { id, source } = next;
    const known = found.get(id);
    if (known) {
      known.sources.push(source);
      continue;
    }
    const contributor = contributorOf(id);
    found.set(id, {
      id,
      entry: find(id),
      level: contributor.level,
      sources: [source],
      grants: contributor.grants.map(({ item }) => item),
      choices: contributor.choices.map(({ item }) => item),
    });
    pending.push(
      ...givenEntries(id, contributor, character).map(({ id: given, ...origin }) => ({
        id: given,
        source: { ...origin, root: source.root },
      })),
    );
  }
  return [...found.values()];
}

export function characterEntryIds(character: CharacterDraft, find: FindEntry, levels?: EntryLevels): string[] {
  return traceEntries(character, find, levels).map(({ id }) => id);
}
