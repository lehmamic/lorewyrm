import { type Entry, type EntryViews, hasEntryOrder } from '@lorewyrm/plugin-api';

import { useLocalize } from '../rule-engine/use-localize';
import { readEntryDetails } from './entry-details';
import { useHintText } from './use-hint-text';
import { useWeightText } from './use-weight-text';

// The key facts of an entry in a list, only for a type whose view says how it is listed.
export function useEntryFactsLine() {
  const localize = useLocalize();
  const hintText = useHintText();
  const weightText = useWeightText();

  return (
    entry: Pick<Entry, 'type' | 'tags' | 'data'>,
    views: EntryViews | undefined,
    without: ReadonlySet<string> = new Set(),
  ): string | null => {
    if (!hasEntryOrder(views, [entry.type])) {
      return null;
    }
    const { weight, price, hints } = readEntryDetails(entry, views, localize);
    const parts = [
      weight && !without.has('weight') ? weightText(weight) : null,
      without.has('price') ? null : price,
      ...hints.filter(({ id }) => !without.has(id)).map(hintText),
    ].filter((part) => part !== null);
    return parts.length > 0 ? parts.join(' \u00b7 ') : null;
  };
}
