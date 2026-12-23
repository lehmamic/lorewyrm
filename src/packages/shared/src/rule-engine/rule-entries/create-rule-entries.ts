import { type Entry, type EntryFilter, type FindEntry, matchesFilter, type PluginPack } from '@lorewyrm/plugin-api';

import { byEntryId } from '../../compendium/by-entry-id';
import type { RuleEntrySource } from '../plugin-host';
import type { RuleEntry } from './rule-entry';

export type RuleEntryLoader = {
  byFilter: (filter: EntryFilter) => Promise<RuleEntry[]>;
  byIds: (ids: readonly string[]) => Promise<RuleEntry[]>;
};

export type RuleEntries = RuleEntrySource & {
  pack: PluginPack;
  find: (id: string) => RuleEntry | null;
  load: (ids: readonly string[]) => Promise<void>;
  search: (filter: EntryFilter) => Promise<RuleEntry[]>;
  subscribe: (listener: () => void) => () => void;
  findEntry: () => FindEntry;
};

const identify = ({ entry, replacedIds }: RuleEntry) => ({ id: entry.id, replacedIds });

export function createRuleEntries(pack: PluginPack, loader: RuleEntryLoader): RuleEntries {
  const packEntries = pack.entries.map((entry): RuleEntry => ({
    entry,
    isOpen: true,
    isInCompendium: false,
    replacedIds: entry.replaces,
  }));
  const packed = byEntryId(packEntries, identify);
  const known = new Map<string, RuleEntry | null>();
  const loading = new Map<string, Promise<void>>();
  const searches = new Map<string, Promise<RuleEntry[]>>();
  const listeners = new Set<() => void>();

  const find = (id: string): RuleEntry | null => known.get(id) ?? packed.get(id) ?? null;
  const createFindEntry = (): FindEntry => (id) => find(id)?.entry ?? null;
  let findEntry = createFindEntry();

  function remember(entries: [string, RuleEntry | null][]) {
    const added = entries.filter(([id]) => !known.has(id));
    if (added.length === 0) {
      return;
    }
    added.forEach(([id, entry]) => known.set(id, entry));
    findEntry = createFindEntry();
    listeners.forEach((listener) => listener());
  }

  async function load(ids: readonly string[]) {
    const missing = [...new Set(ids)].filter((id) => !known.has(id) && !loading.has(id));
    if (missing.length > 0) {
      const request = loader
        .byIds(missing)
        .then((found) => {
          const byId = byEntryId(found, identify);
          const ownPacked = (id: string) => (packed.get(id)?.entry.id === id ? packed.get(id) : undefined);
          remember(
            missing.map((id) => {
              const entry = byId.get(id);
              return [id, (entry?.entry.id === id ? entry : (ownPacked(id) ?? entry ?? packed.get(id))) ?? null];
            }),
          );
        })
        .finally(() => missing.forEach((id) => loading.delete(id)));
      missing.forEach((id) => loading.set(id, request));
    }
    await Promise.all(ids.map((id) => loading.get(id)));
  }

  async function searchAll(filter: EntryFilter): Promise<RuleEntry[]> {
    const inPack = packEntries.filter(({ entry }) => matchesFilter(entry, filter)).map(({ entry }) => entry.id);
    const wanted = [...inPack, ...(filter.ids ?? [])];
    const [found] = await Promise.all([filter.ids ? [] : loader.byFilter(filter), load(wanted)]);
    remember([...byEntryId(found, identify)].filter(([id, entry]) => entry.entry.id === id || !packed.has(id)));
    const all = new Set([...found.map(({ entry }) => entry.id), ...wanted]);
    const ids = filter.ids?.map((id) => known.get(id)?.entry.id ?? id);
    const currentFilter = ids ? { ...filter, ids } : filter;
    const matching = new Map(
      [...all].flatMap((id) => {
        const entry = known.get(id);
        return entry?.isOpen && matchesFilter(entry.entry, currentFilter) ? [[entry.entry.id, entry] as const] : [];
      }),
    );
    return [...matching.values()];
  }

  function search(filter: EntryFilter): Promise<RuleEntry[]> {
    const key = JSON.stringify(filter);
    let result = searches.get(key);
    if (!result) {
      result = searchAll(filter);
      searches.set(key, result);
      result.catch(() => searches.delete(key));
    }
    return result;
  }

  function findRules(id: string): Entry | null {
    const found = known.get(id);
    return (found?.isOpen ? found.entry : packed.get(id)?.entry) ?? null;
  }

  return {
    pack,
    find,
    load,
    search,
    resolve: async (ids) => {
      await load(ids);
      return Object.fromEntries(ids.map((id) => [id, findRules(id)]));
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    findEntry: () => findEntry,
  };
}
