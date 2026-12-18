import { choiceKey } from './helpers';
import type {
  CharacterDraft,
  CharacterEntry,
  Choice,
  ChoiceOption,
  ChoiceSelection,
  Entry,
  EntryFilter,
  Grant,
} from './v1/schema-types';

export type OpenChoice = { key: string; choice: Choice };

export type FindEntry = (id: string) => Entry | null;

export function matchesFilter(entry: Entry, filter: EntryFilter | undefined): boolean {
  const { types, tags, anyTags, ids } = filter ?? {};
  return (
    (!types || types.includes(entry.type)) &&
    (!tags || tags.every((tag) => entry.tags?.includes(tag))) &&
    (!anyTags || anyTags.some((tag) => entry.tags?.includes(tag))) &&
    (!ids || ids.includes(entry.id))
  );
}

type Contribution = { grants: Grant[]; choices: OpenChoice[] };

function ownedEntryIds(entries: readonly CharacterEntry[]): string[] {
  return entries.flatMap((entry) => [entry.id, ...ownedEntryIds(entry.children ?? [])]);
}

function trackValue(track: string, character: CharacterDraft): number {
  return track === 'level' ? (character.level ?? 1) : (character.values[track] ?? 0);
}

export function chosenOptions(choice: Choice, selection: ChoiceSelection | undefined): ChoiceOption[] {
  const offered =
    choice.type === 'pick'
      ? (choice.options ?? [])
      : choice.type === 'table'
        ? choice.rows.map((row) => row.result)
        : [];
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
  return [...new Set(ownedEntryIds(character.entries))].flatMap((id) => {
    const entry = find(id);
    return entry ? contributionOf(entry, character).choices : [];
  });
}

export function characterEntryIds(character: CharacterDraft, find: FindEntry): string[] {
  const found = new Set<string>();
  const picked = Object.entries(character.choices)
    .filter(([key]) => !key.includes(':'))
    .flatMap(([, selection]) => selection.entries ?? []);
  const pending = [...ownedEntryIds(character.entries), ...picked];

  for (let id = pending.shift(); id !== undefined; id = pending.shift()) {
    if (found.has(id)) {
      continue;
    }
    found.add(id);
    const entry = find(id);
    if (entry) {
      const { grants, choices } = contributionOf(entry, character);
      pending.push(
        ...grants.flatMap((grant) => (grant.type === 'entry' ? [grant.entry] : [])),
        ...choices.flatMap((open) => character.choices[open.key]?.entries ?? []),
      );
    }
  }
  return [...found];
}
