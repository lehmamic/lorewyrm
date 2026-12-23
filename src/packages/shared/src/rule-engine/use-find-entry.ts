import { useMemo, useSyncExternalStore } from 'react';

import type { Entry, FindEntry, PluginPack } from '@lorewyrm/plugin-api';

import { byEntryId } from '../compendium/by-entry-id';
import { useRuleEntries } from './rule-entries/rule-entries-context';

const subscribeToNothing = () => () => undefined;

export function useFindEntry(pack: PluginPack): FindEntry {
  const entries = useRuleEntries();
  const findPacked = useMemo<FindEntry>(() => {
    const packed = byEntryId<Entry>(pack.entries, ({ id, replaces }) => ({ id, replacedIds: replaces }));
    return (id) => packed.get(id) ?? null;
  }, [pack]);

  return useSyncExternalStore(entries?.subscribe ?? subscribeToNothing, entries?.findEntry ?? (() => findPacked));
}
