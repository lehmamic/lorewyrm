import type { Entry } from '../v1/schema-types.ts';

export type ReplacedIds = ReadonlyMap<string, string>;

const entryLink = /(?<=\]\(\s*<?|\]:[ \t]*<?|<)entry:([^)\s>]+)/g;

export function replacedIdsOf(entries: readonly Entry[]): ReplacedIds {
  const existing = new Set<string>(entries.map(({ id }) => id));
  return new Map(
    entries.flatMap(({ id, replaces = [] }) =>
      replaces.filter((replaced) => !existing.has(replaced)).map((replaced) => [replaced, id] as const),
    ),
  );
}

export function withoutReplacedIds(value: unknown, ids: ReplacedIds): unknown {
  if (ids.size === 0) {
    return value;
  }
  if (typeof value === 'string') {
    return inText(value, ids);
  }
  if (Array.isArray(value)) {
    return inArray(value, ids);
  }
  return typeof value === 'object' && value !== null ? inObject(value, ids) : value;
}

function inId(value: string, ids: ReplacedIds): string {
  const [id] = value.split('#', 1) as [string];
  const target = ids.get(id);
  return target === undefined ? value : target + value.slice(id.length);
}

function inText(value: string, ids: ReplacedIds): string {
  const renamed = inId(value, ids);
  return renamed === value
    ? value.replace(entryLink, (link, id: string) => (ids.has(id) ? `entry:${ids.get(id)}` : link))
    : renamed;
}

function inArray(items: readonly unknown[], ids: ReplacedIds): unknown[] {
  const written = new Map<string, string>();
  return items.flatMap((item) => {
    if (typeof item !== 'string') {
      return [withoutReplacedIds(item, ids)];
    }
    const renamed = inText(item, ids);
    const first = written.get(renamed);
    if (first !== undefined && first !== item) {
      return [];
    }
    written.set(renamed, item);
    return [renamed];
  });
}

function inObject(value: object, ids: ReplacedIds): object {
  const taken = new Set(Object.keys(value));
  return Object.fromEntries(
    Object.entries(value).flatMap(([name, content]) => {
      const renamed = inId(name, ids);
      if (renamed !== name && taken.size === taken.add(renamed).size) {
        return [];
      }
      return [[renamed, withoutReplacedIds(content, ids)]];
    }),
  );
}
