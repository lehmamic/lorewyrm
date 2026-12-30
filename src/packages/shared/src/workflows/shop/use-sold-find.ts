import { useMemo } from 'react';

import type { PluginPack } from '@lorewyrm/plugin-api';

import { type PackFind, packFind } from '../../rule-engine/pack-find';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import { useFindEntry } from '../../rule-engine/use-find-entry';

// An entry of a locked book is not sold, the rules and the server do not see it either.
export function useSoldFind(pack: PluginPack): PackFind {
  const entries = useRuleEntries();
  const find = useFindEntry(pack);

  return useMemo(
    () =>
      packFind(
        (id) => (entries?.find(id)?.isOpen === false ? (pack.entries.find((one) => one.id === id) ?? null) : find(id)),
        pack,
      ),
    [entries, find, pack],
  );
}
