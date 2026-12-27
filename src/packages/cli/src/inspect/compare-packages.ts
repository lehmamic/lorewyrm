import type { Entry } from '@lorewyrm/plugin-api';

import { entriesOf, hasBookContent, type InspectedPackage, nameOf, PackageKind } from './inspected-package.ts';

export type ChangedItem = { id: string; name: string; type: string; fields: string[] };

export type ListedItem = Omit<ChangedItem, 'fields'>;

export type PackageComparison = {
  base: { label: string; kind: string; id: string; version: string; hasBookContent: boolean };
  isSamePackage: boolean;
  added: ListedItem[];
  removed: ListedItem[];
  changed: ChangedItem[];
  unchanged: number;
  notes: string[];
};

const sectionType = 'book section';
const pluginPartType = 'plugin part';
const nestedFields = ['name', 'description', 'summary', 'data', 'title', 'text'];

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonical);
  }
  if (value !== null && typeof value === 'object') {
    const fields = Object.entries(value).filter(([, item]) => item !== undefined && item !== null);
    return Object.fromEntries(
      fields.sort(([left], [right]) => (left < right ? -1 : 1)).map(([key, item]) => [key, canonical(item)]),
    );
  }
  return value;
}

function isSame(left: unknown, right: unknown): boolean {
  return JSON.stringify(canonical(left ?? null)) === JSON.stringify(canonical(right ?? null));
}

function isPlainObject(value: unknown): value is object {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function changedFields(before: object, after: object): string[] {
  const old = before as Record<string, unknown>;
  const current = after as Record<string, unknown>;
  const keys = [...new Set([...Object.keys(old), ...Object.keys(current)])].filter(
    (key) => !isSame(old[key], current[key]),
  );
  return keys.flatMap((key) =>
    nestedFields.includes(key) && isPlainObject(old[key]) && isPlainObject(current[key])
      ? changedFields(old[key], current[key]).map((nested) => `${key}.${nested}`)
      : [key],
  );
}

type Item = ListedItem & { value: object };

function itemsOf(inspected: InspectedPackage): Map<string, Item> {
  const entries = entriesOf(inspected).map((entry: Entry): Item => {
    return { id: entry.id, name: nameOf(entry), type: entry.type, value: entry };
  });
  const sections = inspected.parts.flatMap((part) =>
    part.books.flatMap((book) =>
      book.chapters.flatMap((chapter) =>
        chapter.sections.map((section): Item => {
          const id = `${book.source}/${chapter.id}/${section.id}`;
          return { id, name: id, type: sectionType, value: section };
        }),
      ),
    ),
  );
  const pluginParts = Object.entries(inspected.plugin?.pack ?? {})
    .filter(([key]) => key !== 'entries')
    .map(([key, value]): Item => ({ id: `pack.json/${key}`, name: key, type: pluginPartType, value: value as object }));
  return new Map([...entries, ...sections, ...pluginParts].map((item) => [item.id, item]));
}

function notCompared({ kind }: InspectedPackage): string {
  return kind === PackageKind.Plugin
    ? 'The manifest, the code and the golden cases are not compared.'
    : 'The manifest is not compared.';
}

export function comparePackages(
  before: InspectedPackage,
  after: InspectedPackage,
  label: string,
  notes: string[] = [],
): PackageComparison {
  const old = itemsOf(before);
  const current = itemsOf(after);
  const listed = ({ id, name, type }: Item): ListedItem => ({ id, name, type });
  const kept = [...current.values()].filter(({ id }) => old.has(id));
  const changed = kept
    .map((item) => ({ ...listed(item), fields: changedFields(old.get(item.id)!.value, item.value) }))
    .filter(({ fields }) => fields.length > 0);

  return {
    base: { label, kind: before.kind, id: before.id, version: before.version, hasBookContent: hasBookContent(before) },
    isSamePackage: before.kind === after.kind && before.id === after.id,
    added: [...current.values()].filter(({ id }) => !old.has(id)).map(listed),
    removed: [...old.values()].filter(({ id }) => !current.has(id)).map(listed),
    changed,
    unchanged: kept.length - changed.length,
    notes: [notCompared(after), ...notes],
  };
}
