import type { FindEntry } from './entry-filter.ts';
import {
  asLaterEntry,
  currentIdOf,
  type EntryLevels,
  matchesLeveled,
  risingEntries,
  runningPicks,
} from './entry-levels.ts';
import { choiceKey, numberedPicks, pickWithin } from './helpers.ts';
import { ownedEntries } from './owned-entries.ts';
import type { CharacterDraft, Choice, ChoiceOption, ChoiceSelection, Entry, Grant } from './v1/schema-types.ts';

export type OpenChoice = { key: string; choice: Choice };

type Contribution = { grants: Grant[]; choices: OpenChoice[] };

export type ProgressionPoint = { track: string; at: number };

type Stepped<T> = { item: T; pick: number; step?: ProgressionPoint };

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
  return offered
    .filter((option, index) => offered.indexOf(option) === index)
    .flatMap((option) => chosen.filter((id) => id === option.id).map(() => option));
}

function contributionOf(entry: Entry, character: CharacterDraft, level: number, pick: number): SteppedContribution {
  const { progression } = entry;
  const progress = progression && progression.track !== 'level' ? (character.values[progression.track] ?? 0) : level;
  const steps = progression
    ? progression.steps
        .filter((step) => step.at <= progress)
        .map((step) => ({ ...step, point: { track: progression.track, at: step.at } }))
    : [];
  const stepped = <T>(items: readonly T[] = [], step?: ProgressionPoint, number = pick): Stepped<T>[] =>
    items.map((item) => ({ item, step, pick: number }));
  const grants = [...stepped(entry.grants), ...steps.flatMap((step) => stepped(step.grants, step.point))];
  const choiceGrants = (from: readonly Stepped<Grant>[]) =>
    from.flatMap(({ item, ...at }) => (item.type === 'choice' ? [{ item: item.choice, ...at }] : []));
  const choices: Stepped<OpenChoice>[] = [];
  const pending: Stepped<Choice>[] = [
    ...stepped((entry.choices ?? []).filter((choice) => (choice.level ?? 0) <= progress)),
    ...steps.flatMap((step) => stepped(step.choices, step.point)),
    ...choiceGrants(grants),
  ];

  for (let next = pending.shift(); next; next = pending.shift()) {
    const { item: choice, step, pick: around } = next;
    const key = choiceKey(entry.id, choice.id, around);
    if (choices.some((open) => open.item.key === key)) {
      continue;
    }
    choices.push({ item: { key, choice }, step, pick: around });
    const chosen = chosenOptions(choice, character.choices[key]);
    // Two rows of a table can have the same id, only the same option again is a further pick
    const numberOf = (option: ChoiceOption, index: number) =>
      chosen.slice(0, index + 1).filter((other) => other === option).length;
    const added = chosen.flatMap((option, index) =>
      stepped(option.grants, step, pickWithin(around, numberOf(option, index))),
    );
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
  // From 2 on, when the same option was picked before in the same choice.
  pick?: number;
};

export type TracedEntry = { id: string; entry: Entry | null; level: number; sources: EntryOrigin[] } & Contribution;

export const ownedSource = 'owned';

export const addedSource = 'added';

type Root = { id: string; source: EntryOrigin };

const further = (pick = 1) => (pick > 1 ? { pick } : {});

function rootsOf(character: CharacterDraft): Root[] {
  return [
    ...ownedEntries(character.entries).map(({ id, as: role, pick }) => ({
      id,
      source: { from: ownedSource, root: id, role, ...further(pick) },
    })),
    ...ownedEntries(character.additions).map(({ id, as: role }) => ({
      id,
      source: { from: addedSource, root: id, role },
    })),
    ...Object.entries(character.choices)
      .filter(([key]) => !key.includes(':'))
      .flatMap(([key, selection]) =>
        numberedPicks(selection.entries ?? []).map(({ id, pick }) => ({
          id,
          source: { from: key, root: key, ...further(pick) },
        })),
      ),
  ];
}

type GivenEntry = { id: string } & Omit<EntryOrigin, 'root'>;

function givenEntries(from: string, { grants, choices }: Contributor, character: CharacterDraft): GivenEntry[] {
  return [
    ...grants.flatMap(({ item: grant, step, pick }) =>
      grant.type === 'entry'
        ? [{ id: grant.entry, from, role: grant.as, ...(step && { step }), ...further(pick) }]
        : [],
    ),
    ...choices.flatMap(({ item: { key, choice }, step, pick: around }) =>
      numberedPicks(character.choices[key]?.entries ?? []).map(({ id, pick }) => ({
        id,
        from: key,
        role: choice.type === 'pick' ? choice.grantAs : undefined,
        ...(step && { step }),
        ...further(pickWithin(around, pick)),
      })),
    ),
  ];
}

function contributorsOf(
  character: CharacterDraft,
  find: FindEntry,
  levels: EntryLevels | undefined,
): (id: string, pick?: number) => Contributor {
  const full = character.level ?? 1;
  const contributorAt = (entry: Entry | null, level: number, pick: number): Contributor => ({
    level,
    ...(entry ? contributionOf(entry, character, level, pick) : { grants: [], choices: [] }),
  });
  if (!levels) {
    return (id, pick = 1) => contributorAt(find(id), full, pick);
  }

  const risingOf = risingEntries(character, find, levels);
  const { characterLevel } = levels;
  const isOfCharacter = (id: string) => characterLevel !== undefined && matchesLeveled(id, find, characterLevel);
  const reached = new Map<string, Contributor>();
  const placeOf = (id: string, pick: number) => `${currentIdOf(id, find)}@${pick}`;
  const pending = rootsOf(character).map(({ id, source: { pick = 1 } }) => ({ id, pick, level: full }));
  for (let next = pending.shift(); next; next = pending.shift()) {
    const rising = risingOf(next.id);
    const level = rising?.level ?? (isOfCharacter(next.id) ? full : next.level);
    const place = placeOf(next.id, next.pick);
    const known = reached.get(place);
    // What an entry gives only grows with its level, so the highest one is found once nothing rises any more
    if (known && known.level >= level) {
      continue;
    }
    const entry = rising?.level === 0 ? null : find(next.id);
    const giving = entry && rising?.isFirst === false ? asLaterEntry(entry, levels) : entry;
    const contributor = contributorAt(giving, level, next.pick);
    reached.set(place, contributor);
    pending.push(...givenEntries(next.id, contributor, character).map(({ id, pick = 1 }) => ({ id, pick, level })));
  }
  return (id, pick = 1) => reached.get(placeOf(id, pick))!;
}

export function openChoices(character: CharacterDraft, find: FindEntry, levels?: EntryLevels): OpenChoice[] {
  const all = ownedEntries(character.entries).map(({ id, pick = 1 }) => ({ id, pick }));
  const owned = all.filter(
    (one, index) => all.findIndex(({ id, pick }) => id === one.id && pick === one.pick) === index,
  );
  const known = new Set(owned.map(({ id }) => currentIdOf(id, find)));
  const picked = levels ? runningPicks(character, levels).filter((id) => !known.has(currentIdOf(id, find))) : [];
  const contributorOf = contributorsOf(character, find, levels);
  return [...owned, ...picked.map((id) => ({ id, pick: 1 }))].flatMap(({ id, pick }) =>
    contributorOf(id, pick).choices.map(({ item }) => item),
  );
}

export function traceEntries(character: CharacterDraft, find: FindEntry, levels?: EntryLevels): TracedEntry[] {
  const contributorOf = contributorsOf(character, find, levels);
  const found = new Map<string, TracedEntry>();
  const seen = new Set<string>();
  const pending = rootsOf(character);

  for (let next = pending.shift(); next; next = pending.shift()) {
    const { id, source } = next;
    const { pick = 1 } = source;
    const known = found.get(id);
    known?.sources.push(source);
    if (seen.has(`${id}@${pick}`)) {
      continue;
    }
    seen.add(`${id}@${pick}`);
    const contributor = contributorOf(id, pick);
    const grants = contributor.grants.map(({ item }) => item);
    const choices = contributor.choices.map(({ item }) => item);
    if (known) {
      known.grants.push(...grants.filter((grant) => !known.grants.includes(grant)));
      known.choices.push(...choices);
    } else {
      found.set(id, { id, entry: find(id), level: contributor.level, sources: [source], grants, choices });
    }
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
