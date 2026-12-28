import { type EntrySection, type EntryView, type EntryViews, listedEntrySections } from '@lorewyrm/plugin-api';

import { isJsonObject, parseJson } from './parse-json';

export type ListedRow = {
  readonly type: string;
  readonly tags: readonly string[];
  readonly view: string | null | undefined;
};

export function viewsOfRows(rows: readonly ListedRow[]): EntryViews {
  const views = new Map<string, EntryView>();
  for (const { type, view } of rows) {
    if (views.has(type)) {
      continue;
    }
    const parsed = parseJson(view);
    if (isJsonObject(parsed)) {
      views.set(type, parsed);
    }
  }
  return Object.fromEntries(views);
}

// Keeps the order of the server.
export function sectionsOfRows<T extends ListedRow>(rows: readonly T[], views: EntryViews): EntrySection<T>[] {
  return listedEntrySections(rows, { entryOf: ({ type, tags }) => ({ type, tags: [...tags] }), views });
}
