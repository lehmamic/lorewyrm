import { useMemo, useSyncExternalStore } from 'react';

import type { Entry, FindEntry, PluginPack } from '@lorewyrm/plugin-api';

import { useRuleEntries } from './rule-entries/rule-entries-context';

const subscribeToNothing = () => () => undefined;

export function useFindEntry(pack: PluginPack): FindEntry {
  const entries = useRuleEntries();
  const findPacked = useMemo<FindEntry>(() => {
    const packed = new Map<string, Entry>(pack.entries.map((entry) => [entry.id, entry]));
    return (id) => packed.get(id) ?? null;
  }, [pack]);

  return useSyncExternalStore(entries?.subscribe ?? subscribeToNothing, entries?.findEntry ?? (() => findPacked));
}
