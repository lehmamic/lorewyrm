import { useCallback } from 'react';

import type { FindEntry, PluginPack } from '@lorewyrm/plugin-api';

import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import { useFindEntry } from '../../rule-engine/use-find-entry';

// An entry of a locked book is not sold, the rules and the server do not see it either.
export function useSoldFind(pack: PluginPack): FindEntry {
  const entries = useRuleEntries();
  const find = useFindEntry(pack);

  return useCallback(
    (id) => (entries?.find(id)?.isOpen === false ? (pack.entries.find((one) => one.id === id) ?? null) : find(id)),
    [entries, find, pack],
  );
}
