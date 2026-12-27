import type { ContentsPart, Entry, FindEntry } from '@lorewyrm/plugin-api';

import { LoadStatus } from '../../rule-engine/rule-entries/load-status';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import { useLoadRuleEntries } from '../../rule-engine/rule-entries/use-load-rule-entries';
import { partsOf } from '../inventory-unpack';
import type { ShownItem } from '../sheet-content';

export const Unpackable = {
  Ready: 'ready' as Unpackable,
  Loading: 'loading' as Unpackable,
  Missing: 'missing' as Unpackable,
};
export type Unpackable = 'ready' | 'loading' | 'missing';

// The parts are loaded on their own, so that the sheet does not show its loading state for them.
export function useUnpacking(items: readonly ShownItem[], find: FindEntry) {
  const ruleEntries = useRuleEntries();
  const status = useLoadRuleEntries([
    ...new Set(items.flatMap(({ entry }) => entry?.contents?.map((part) => part.entry) ?? [])),
  ]);
  const currentId = (id: string) => find(id)?.id ?? id;
  const carried = new Set(items.flatMap(({ item }) => ('entry' in item ? [currentId(item.entry)] : [])));
  const mayRead = (id: string) => (ruleEntries ? ruleEntries.find(id)?.isOpen === true : find(id) !== null);

  const unpackable = (entry: Entry | null): Unpackable | null => {
    const parts: ContentsPart[] = partsOf(entry, currentId);
    const notCarried = parts.filter((part) => !carried.has(part.entry));
    if (parts.length === 0) {
      return null;
    }
    if (notCarried.length > 0 && status === LoadStatus.Loading) {
      return Unpackable.Loading;
    }
    // Why: after a failed request only the server knows whether the player may read the parts.
    return status === LoadStatus.Failed || notCarried.every((part) => mayRead(part.entry))
      ? Unpackable.Ready
      : Unpackable.Missing;
  };

  return { currentId, unpackable };
}
