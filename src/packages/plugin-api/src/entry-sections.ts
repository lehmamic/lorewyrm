import { groupOf } from './entry-view-groups.ts';
import type { Entry, EntryView, EntryViewGroup, EntryViews } from './v1/schema-types.ts';

export type EntrySection<T> =
  | { kind: 'all'; items: T[] }
  | { kind: 'group'; type: string; group: EntryViewGroup; items: T[] }
  | { kind: 'type'; type: string; items: T[] }
  | { kind: 'other'; items: T[] };

type Ranked<T> = { item: T; id: string; section: number; type: number; numbers: number[] };

function viewOf(views: EntryViews | undefined, type: string): EntryView | undefined {
  return views && Object.hasOwn(views, type) ? views[type] : undefined;
}

function numberAt(data: unknown, path: string): number {
  const value = path
    .split('.')
    .reduce<unknown>(
      (node, key) =>
        typeof node === 'object' && node !== null && Object.hasOwn(node, key)
          ? (node as Record<string, unknown>)[key]
          : undefined,
      data,
    );
  return typeof value === 'number' ? value : Number.POSITIVE_INFINITY;
}

function compareNumbers(left: number[], right: number[]): number {
  const index = left.findIndex((value, position) => value !== right[position]);
  return index < 0 ? 0 : left[index]! < right[index]! ? -1 : 1;
}

// Whether lists of these types have an order of their own, else they are alphabetical.
export function hasEntryOrder(views: EntryViews | undefined, types: readonly string[] | undefined): boolean {
  return (types ?? []).some((type) => {
    const view = viewOf(views, type);
    return Boolean(view?.groups?.length || view?.sort?.length);
  });
}

// A single section of another kind than a group needs no heading.
function withoutSoleHeading<T>(sections: EntrySection<T>[]): EntrySection<T>[] {
  const [only, second] = sections;
  return only && !second && only.kind !== 'group' ? [{ kind: 'all', items: only.items }] : sections;
}

export function entrySectionKey<T>(section: EntrySection<T>): string {
  switch (section.kind) {
    case 'group':
      return `${section.type}/${section.group.id}`;
    case 'type':
      return section.type;
    default:
      return section.kind;
  }
}

// The sections of entries which are already in their order, such as a page of a search. Never sorts.
export function listedEntrySections<T>(
  items: readonly T[],
  {
    entryOf,
    views,
  }: {
    entryOf: (item: T) => Pick<Entry, 'type' | 'tags'>;
    views: EntryViews | undefined;
  },
): EntrySection<T>[] {
  const types = items.map((item) => entryOf(item).type);
  if (!hasEntryOrder(views, types)) {
    return items.length ? [{ kind: 'all', items: [...items] }] : [];
  }
  const sections: EntrySection<T>[] = [];
  for (const item of items) {
    const entry = entryOf(item);
    const view = viewOf(views, entry.type);
    const group = view && groupOf(view, entry);
    const section: EntrySection<T> = group
      ? { kind: 'group', type: entry.type, group, items: [item] }
      : view?.groups?.length
        ? { kind: 'other', items: [item] }
        : { kind: 'type', type: entry.type, items: [item] };
    const last = sections.at(-1);
    if (last && entrySectionKey(last) === entrySectionKey(section)) {
      last.items.push(item);
    } else {
      sections.push(section);
    }
  }
  return withoutSoleHeading(sections);
}

export function entrySections<T>(
  items: readonly T[],
  {
    entryOf,
    types,
    views,
    compareNames,
  }: {
    entryOf: (item: T) => Pick<Entry, 'id' | 'type' | 'tags' | 'data'>;
    types: readonly string[] | undefined;
    views: EntryViews | undefined;
    compareNames: (left: T, right: T) => number;
  },
): EntrySection<T>[] {
  const compareIds = (left: string, right: string) => (left < right ? -1 : Number(left > right));
  const listed = [...new Set(types)];
  if (!hasEntryOrder(views, listed)) {
    const sorted = [...items].sort(
      (left, right) => compareNames(left, right) || compareIds(entryOf(left).id, entryOf(right).id),
    );
    return sorted.length ? [{ kind: 'all', items: sorted }] : [];
  }

  const sections: EntrySection<T>[] = [];
  const places = new Map<string, number>();
  for (const type of listed) {
    const groups = viewOf(views, type)?.groups;
    if (groups?.length) {
      for (const group of groups) {
        places.set(`${type}/${group.id}`, sections.push({ kind: 'group', type, group, items: [] }) - 1);
      }
    } else {
      places.set(type, sections.push({ kind: 'type', type, items: [] }) - 1);
    }
  }
  const other = sections.push({ kind: 'other', items: [] }) - 1;

  const ranked = items.map((item): Ranked<T> => {
    const entry = entryOf(item);
    const position = listed.indexOf(entry.type);
    const view = position < 0 ? undefined : viewOf(views, entry.type);
    const group = view && groupOf(view, entry);
    return {
      item,
      id: entry.id,
      section: places.get(group ? `${entry.type}/${group.id}` : entry.type) ?? other,
      type: position < 0 ? listed.length : position,
      numbers: view?.sort?.map((path) => numberAt(entry.data, path)) ?? [],
    };
  });
  ranked.sort(
    (left, right) =>
      left.section - right.section ||
      left.type - right.type ||
      compareNumbers(left.numbers, right.numbers) ||
      compareNames(left.item, right.item) ||
      compareIds(left.id, right.id),
  );
  for (const { item, section } of ranked) {
    sections[section]!.items.push(item);
  }

  return withoutSoleHeading(sections.filter((section) => section.items.length > 0));
}
