import {
  type Entry,
  type EntryFilter,
  type FindEntry,
  isEntryId,
  matchesFilter,
  type PluginPack,
  type ReplacedIds,
  withoutReplacedIds,
} from '@lorewyrm/plugin-api';

import { byEntryId } from '../../compendium/by-entry-id';
import type { RuleEntrySource } from '../plugin-host';
import type { RuleEntry } from './rule-entry';

export type RuleEntryLoader = {
  byFilter: (filter: EntryFilter) => Promise<RuleEntry[]>;
  byIds: (ids: readonly string[]) => Promise<RuleEntry[]>;
};

export type RuleEntries = Omit<RuleEntrySource, 'search'> & {
  pack: PluginPack;
  pluginId: string | null;
  find: (id: string) => RuleEntry | null;
  load: (ids: readonly string[]) => Promise<void>;
  isLoaded: (id: string) => boolean;
  search: (filter: EntryFilter) => Promise<RuleEntry[]>;
  subscribe: (listener: () => void) => () => void;
  findEntry: () => FindEntry;
};

const identify = ({ entry, replacedIds }: RuleEntry) => ({ id: entry.id, replacedIds });

function withCurrentRules(entry: Entry, replaced: ReplacedIds): Entry {
  const { id, replaces, ...rules } = entry;
  return { ...(withoutReplacedIds(rules, replaced) as typeof rules), id, ...(replaces && { replaces }) };
}

export function createRuleEntries(
  pack: PluginPack,
  loader: RuleEntryLoader,
  replaced: ReplacedIds = new Map(),
  pluginId: string | null = null,
): RuleEntries {
  const currentId = (id: string) => replaced.get(id) ?? id;
  const withRules = (found: RuleEntry[]): RuleEntry[] =>
    replaced.size === 0 ? found : found.map((item) => ({ ...item, entry: withCurrentRules(item.entry, replaced) }));
  const packEntries = withRules(
    pack.entries.map((entry) => ({ entry, isOpen: true, isInCompendium: false, replacedIds: entry.replaces })),
  );
  const packed = byEntryId(packEntries, identify);
  const known = new Map<string, RuleEntry | null>();
  const loading = new Map<string, Promise<void>>();
  const searches = new Map<string, Promise<RuleEntry[]>>();
  const listeners = new Set<() => void>();

  const find = (id: string): RuleEntry | null => known.get(currentId(id)) ?? packed.get(currentId(id)) ?? null;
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
    // The server refuses a whole request when one id in it is not valid, and its own rule engine skips such ids.
    const wanted = [...new Set(ids.map(currentId))].filter(isEntryId);
    const missing = wanted.filter((id) => !known.has(id) && !loading.has(id));
    if (missing.length > 0) {
      const request = loader
        .byIds(missing)
        .then((found) => {
          const byId = byEntryId(withRules(found), identify);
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
    await Promise.all(wanted.map((id) => loading.get(id)));
  }

  async function searchAll(filter: EntryFilter): Promise<RuleEntry[]> {
    const inPack = packEntries.filter(({ entry }) => matchesFilter(entry, filter)).map(({ entry }) => entry.id);
    const wanted = [...inPack, ...(filter.ids ?? []).map(currentId)];
    const [found] = await Promise.all([filter.ids ? [] : loader.byFilter(filter).then(withRules), load(wanted)]);
    remember([...byEntryId(found, identify)].filter(([id, entry]) => entry.entry.id === id || !packed.has(id)));
    const all = new Set([...found.map(({ entry }) => entry.id), ...wanted]);
    const ids = filter.ids?.map((id) => find(id)?.entry.id ?? id);
    const exceptIds = filter.exceptIds?.map((id) => currentId(id) as Entry['id']);
    const currentFilter = { ...filter, ...(ids && { ids }), ...(exceptIds && { exceptIds }) };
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
    const found = known.get(currentId(id));
    return (found?.isOpen ? found.entry : packed.get(currentId(id))?.entry) ?? null;
  }

  return {
    pack,
    pluginId,
    find,
    load,
    isLoaded: (id) => known.has(currentId(id)),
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
