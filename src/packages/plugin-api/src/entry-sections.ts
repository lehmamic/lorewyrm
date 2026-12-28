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

/** The sections of a list of entries: groups and order as the views of the listed types state them. */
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
  const ordered = listed.some((type) => {
    const view = viewOf(views, type);
    return view?.groups?.length || view?.sort?.length;
  });
  if (!ordered) {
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

  const filled = sections.filter((section) => section.items.length > 0);
  const [only, second] = filled;
  return only && !second && only.kind !== 'group' ? [{ kind: 'all', items: only.items }] : filled;
}
