import { readFileSync } from 'node:fs';

import { parse } from 'yaml';

import type { Entry } from '@lorewyrm/plugin-api';

import { displayPath } from '../read-json.ts';
import { entriesOf, type InspectedPackage, nameOf, textsOf } from './inspected-package.ts';
import { type EntryIndex, kebabCase, type Relations, typeNames } from './relations.ts';

export type Reference = { file: string; source?: string; lists: Record<string, string[]> };

export type ReferenceList = {
  key: string;
  type?: string;
  expected: number;
  found: number;
  missing: string[];
  split: { name: string; entries: string[] }[];
  otherLevel: { name: string; levels: number[] }[];
  choices: string[];
  additional: { id: string; name: string }[];
};

export type ReferenceComparison = { file: string; source?: string; isLimitedToSource: boolean; lists: ReferenceList[] };

type NamedEntry = { entry: Entry; names: string[] };

// Why: glossaries mark the kind of a term, such as "Blinded [Condition]".
const kindSuffix = /\s\[[^\]]+\]$/;
// Why: level 0 stands for an entry a character picks at no fixed level, such as a metamagic option.
const withoutLevel = 0;
const leveledRow = /^(.+?)\/(\d+)\/(.+)$/;

export function readReference(path: string): Reference {
  const file = displayPath(path);
  let data: unknown;
  try {
    data = parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new Error(`${file} is no readable reference list (${(error as Error).message}).`, { cause: error });
  }
  const values = data !== null && typeof data === 'object' && !Array.isArray(data) ? Object.entries(data) : [];
  const lists = values.filter((item): item is [string, string[]] => Array.isArray(item[1]));
  for (const [key, items] of lists) {
    const other = items.find((item: unknown) => typeof item !== 'string') as unknown;
    if (other !== undefined) {
      throw new Error(
        `${file}: the list "${key}" holds ${JSON.stringify(other)}, which is no text. Put names in quotes.`,
      );
    }
  }
  if (lists.length === 0) {
    throw new Error(`${file} has no lists of names, such as "spells: [Light, Shield]".`);
  }
  const source = values.find(([key]) => key === 'source')?.[1] as unknown;
  return { file, source: typeof source === 'string' ? source : undefined, lists: Object.fromEntries(lists) };
}

export function normalizedName(name: string): string {
  return name
    .normalize('NFC')
    .replace(/[’‘`´]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function namesIn(entry: Entry, source: string | undefined): string[] {
  const variant = source ? entry.variants?.find((item) => item.source === source) : undefined;
  return Object.values(textsOf(variant?.name ?? entry.name)).map(normalizedName);
}

function namedEntries(inspected: InspectedPackage, source: string | undefined): NamedEntry[] {
  return entriesOf(inspected).flatMap((entry) => {
    const isInSource = [...(entry.sources ?? []), ...(entry.variants ?? [])].some((item) => item.source === source);
    return !source || isInSource ? [{ entry, names: namesIn(entry, source) }] : [];
  });
}

export function compareWithReference(
  inspected: InspectedPackage,
  reference: Reference,
  { index, relations }: { index: EntryIndex; relations: Relations },
): ReferenceComparison {
  const isLimitedToSource =
    reference.source !== undefined &&
    inspected.parts.some((part) => part.sources.some((source) => source.id === reference.source));
  const source = isLimitedToSource ? reference.source : undefined;
  const entries = namedEntries(inspected, source);
  const types = [...new Set(entriesOf(inspected).map((entry) => entry.type))];

  const lists = Object.entries(reference.lists).map(([key, names]) => {
    const type = types.find((candidate) => typeNames(candidate).includes(kebabCase(key)));
    const candidates = entries.filter(({ entry }) => entry.type === type);
    return compareList(key, type, names, candidates, entries, source, index, relations);
  });
  return { file: reference.file, source: reference.source, isLimitedToSource, lists };
}

function compareList(
  key: string,
  type: string | undefined,
  names: string[],
  candidates: NamedEntry[],
  all: NamedEntry[],
  source: string | undefined,
  index: EntryIndex,
  relations: Relations,
): ReferenceList {
  const used = new Set<string>();
  const result: ReferenceList = {
    key,
    type,
    expected: names.length,
    found: 0,
    missing: [],
    split: [],
    otherLevel: [],
    choices: [],
    additional: [],
  };
  const named = (name: string) => candidates.filter((candidate) => candidate.names.includes(name));

  for (const name of names) {
    const row = leveledRow.exec(name);
    if (row) {
      compareRow(name, row, all, source, index, relations, result, used);
      continue;
    }
    const exact = [name, name.replace(kindSuffix, '')]
      .map((candidate) => named(normalizedName(candidate)))
      .find((matches) => matches.length > 0);
    if (exact) {
      result.found += 1;
      exact.forEach(({ entry }) => used.add(entry.id));
      continue;
    }
    const parts = candidates.filter((candidate) =>
      candidate.names.some((item) => item.startsWith(`${normalizedName(name)} (`)),
    );
    if (parts.length > 0) {
      result.found += 1;
      result.split.push({ name, entries: parts.map(({ entry }) => nameOf(entry)) });
      parts.forEach(({ entry }) => used.add(entry.id));
    } else {
      result.missing.push(name);
    }
  }

  result.additional = candidates
    .filter(({ entry }) => !used.has(entry.id))
    .map(({ entry }) => ({ id: entry.id, name: nameOf(entry) }));
  return result;
}

function compareRow(
  row: string,
  [, owner, level, name]: RegExpExecArray,
  all: NamedEntry[],
  source: string | undefined,
  index: EntryIndex,
  relations: Relations,
  result: ReferenceList,
  used: Set<string>,
): void {
  const at = Number(level);
  const owners = all.filter(({ entry, names }) => entry.progression && names.includes(normalizedName(owner!)));
  const levels = owners.flatMap(({ entry }) => relations.levels.get(entry.id) ?? []);
  const isNamed = (entry: Entry | undefined): entry is Entry =>
    entry !== undefined && namesIn(entry, source).includes(normalizedName(name!));

  if (at === withoutLevel) {
    const related = [
      ...owners.flatMap(({ entry }) => [...(relations.members.get(entry.id)?.values() ?? [])].flat()),
      ...levels.flatMap((item) => [
        ...item.grants.map((id) => index.byId.get(id)),
        ...item.choices.flatMap((choice) => choice.found),
      ]),
    ].filter(isNamed);
    related.forEach(({ id }) => used.add(id));
    if (related.length > 0) {
      result.found += 1;
    } else {
      result.missing.push(row);
    }
    return;
  }

  const granted = levels.flatMap((item) =>
    item.grants
      .map((id) => index.byId.get(id))
      .filter(isNamed)
      .map((entry) => ({ id: entry.id, at: item.at })),
  );
  granted.forEach(({ id }) => used.add(id));

  if (granted.some((item) => item.at === at)) {
    result.found += 1;
  } else if (granted.length > 0) {
    result.otherLevel.push({ name: row, levels: granted.map((item) => item.at ?? 0) });
  } else if (levels.some((item) => item.at === at && item.choices.length > 0)) {
    result.choices.push(row);
  } else {
    result.missing.push(row);
  }
}
