import type { Choice, Entry, EntryFilter, Grant, LocalizedText } from '@lorewyrm/plugin-api';

import { textIn } from './inspected-package.ts';

export type EntryIndex = { all: Entry[]; byId: Map<string, Entry>; byType: Map<string, Entry[]> };

export type OwnedChoice = {
  id: string;
  label: string;
  level?: number;
  isPick: boolean;
  filter?: EntryFilter;
  found: Entry[];
  options: number;
};

export type OwnedLevel = { at?: number; grants: string[]; choices: OwnedChoice[] };

export type Relations = {
  levels: Map<string, OwnedLevel[]>;
  members: Map<string, Map<string, Entry[]>>;
  owners: Map<string, Set<string>>;
  reachable: Set<string>;
};

export function indexEntries(entries: Entry[]): EntryIndex {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const all = [...byId.values()];
  return { all, byId, byType: Map.groupBy(all, (entry) => entry.type) };
}

export function matchingEntries(filter: EntryFilter, index: EntryIndex): Entry[] {
  const { types, tags, anyTags, ids, exceptIds } = filter;
  const candidates = types ? types.flatMap((type) => index.byType.get(type) ?? []) : index.all;
  return candidates.filter(
    (entry) =>
      (!tags || tags.every((tag) => entry.tags?.includes(tag))) &&
      (!anyTags || anyTags.some((tag) => entry.tags?.includes(tag))) &&
      (!ids || ids.includes(entry.id)) &&
      !exceptIds?.includes(entry.id),
  );
}

export function typeNames(type: string): string[] {
  return [type, `${type}s`, `${type}es`, ...(type.endsWith('y') ? [`${type.slice(0, -1)}ies`] : [])];
}

export function kebabCase(key: string): string {
  return key.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

export function choicesIn(choices: Choice[] | undefined, grants: Grant[] | undefined): Choice[] {
  const direct = [
    ...(choices ?? []),
    ...(grants ?? []).flatMap((grant) => ('choice' in grant && grant.type === 'choice' ? [grant.choice] : [])),
  ];
  return direct.flatMap((choice) => [
    choice,
    ...choicesIn(
      [],
      optionsOf(choice).flatMap((option) => option.grants ?? []),
    ),
  ]);
}

function optionsOf(choice: Choice): { label?: LocalizedText; grants?: Grant[] }[] {
  if (choice.type === 'pick' && 'options' in choice) {
    return choice.options ?? [];
  }
  return choice.type === 'table' && 'rows' in choice ? choice.rows.map((row) => row.result) : [];
}

function grantedIds(grants: Grant[] | undefined): string[] {
  return (grants ?? []).flatMap((grant) => ('entry' in grant && grant.type === 'entry' ? [grant.entry] : []));
}

export function ownedChoice(choice: Choice, level: number | undefined, index: EntryIndex): OwnedChoice {
  const filter = choice.type === 'pick' && 'from' in choice ? choice.from : undefined;
  return {
    id: choice.id,
    label: textIn(choice.label) || choice.id,
    level: choice.level ?? level,
    isPick: choice.type === 'pick',
    filter,
    found: filter ? matchingEntries(filter, index) : [],
    options: optionsOf(choice).length,
  };
}

function levelsOf(entry: Entry, index: EntryIndex): OwnedLevel[] {
  const parts = [{ at: undefined, grants: entry.grants, choices: entry.choices }, ...(entry.progression?.steps ?? [])];
  const levels = new Map<number | undefined, OwnedLevel>();
  const levelAt = (at: number | undefined) => {
    const level = levels.get(at) ?? { at, grants: [], choices: [] };
    levels.set(at, level);
    return level;
  };
  for (const { at, grants, choices } of parts) {
    levelAt(at).grants.push(...grantedIds(grants));
    for (const choice of choicesIn(choices, grants).map((item) => ownedChoice(item, at, index))) {
      levelAt(choice.level).choices.push(choice);
    }
  }
  return [...levels.values()]
    .filter(({ grants, choices }) => grants.length > 0 || choices.length > 0)
    .sort((left, right) => (left.at ?? 0) - (right.at ?? 0));
}

function optionGrants(entry: Entry): string[] {
  const parts = [entry, ...(entry.progression?.steps ?? [])];
  return parts.flatMap(({ choices, grants }) =>
    choicesIn(choices, grants).flatMap((choice) => optionsOf(choice).flatMap((option) => grantedIds(option.grants))),
  );
}

function ownersOf(entry: Entry, index: EntryIndex, typeOfKey: Map<string, string>): Entry[] {
  return Object.entries(entry.data ?? {}).flatMap(([key, value]) => {
    const type = typeOfKey.get(kebabCase(key));
    if (!type) {
      return [];
    }
    return (Array.isArray(value) ? value : [value]).flatMap((item: unknown) => {
      if (typeof item !== 'string') {
        return [];
      }
      const id = item.includes(':') ? item : `${entry.id.split(':')[0]}:${type}:${item}`;
      const owner = index.byId.get(id);
      return owner && owner.type === type && owner !== entry ? [owner] : [];
    });
  });
}

export function relationsOf(index: EntryIndex): Relations {
  const typeOfKey = new Map([...index.byType.keys()].flatMap((type) => typeNames(type).map((name) => [name, type])));
  const relations: Relations = { levels: new Map(), members: new Map(), owners: new Map(), reachable: new Set() };

  for (const entry of index.all) {
    const levels = levelsOf(entry, index);
    if (levels.length > 0) {
      relations.levels.set(entry.id, levels);
    }
    for (const { grants, choices } of levels) {
      grants.forEach((id) => relations.reachable.add(id));
      choices.forEach((choice) => choice.found.forEach(({ id }) => relations.reachable.add(id)));
    }
    optionGrants(entry).forEach((id) => relations.reachable.add(id));

    const owners = new Set(ownersOf(entry, index, typeOfKey).map((owner) => owner.id));
    if (owners.size > 0) {
      relations.owners.set(entry.id, owners);
    }
    for (const owner of owners) {
      const members = relations.members.get(owner) ?? new Map<string, Entry[]>();
      members.set(entry.type, [...(members.get(entry.type) ?? []), entry]);
      relations.members.set(owner, members);
    }
  }
  return relations;
}
