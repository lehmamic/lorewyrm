import { useCallback } from 'react';

import { type Entry, entrySections, type EntryViews } from '@lorewyrm/plugin-api';

import { useLocale } from '../i18n/locale-provider';
import { useLocalize } from '../rule-engine/use-localize';

export function useSortEntries(views: EntryViews | undefined) {
  const localize = useLocalize();
  const { locale } = useLocale();

  return useCallback(
    <T>(items: readonly T[], entryOf: (item: T) => Entry, types: readonly string[] | undefined) =>
      entrySections(items, {
        entryOf,
        types,
        views,
        compareNames: (left, right) =>
          localize(entryOf(left).name).localeCompare(localize(entryOf(right).name), locale),
      }),
    [locale, localize, views],
  );
}
