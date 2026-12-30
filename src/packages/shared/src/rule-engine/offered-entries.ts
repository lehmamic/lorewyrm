import {
  answeredOfferFilters,
  type Entry,
  type FindEntry,
  knownOfferFilters,
  matchesFilter,
  type OfferedEntries,
  type OfferFilters,
  type PluginBundle,
  type PluginPack,
  type StepOptions,
  type StepRequest,
} from '@lorewyrm/plugin-api';

import { byEntryId } from '../compendium/by-entry-id';
import type { RuleEntrySource } from './plugin-host';

type SearchableSource = Required<RuleEntrySource>;

function packSource({ entries }: PluginPack): SearchableSource {
  const index = byEntryId<Entry>(entries, ({ id, replaces }) => ({ id, replacedIds: replaces }));
  return {
    resolve: (ids) => Promise.resolve(Object.fromEntries(ids.map((id) => [id, index.get(id) ?? null]))),
    search: (filter) =>
      Promise.resolve(entries.filter((entry) => matchesFilter(entry, filter)).map((entry) => ({ entry }))),
  };
}

async function readWithEntries<T>({ resolve }: RuleEntrySource, read: (find: FindEntry) => T): Promise<T> {
  const found = new Map<string, Entry | null>();
  for (;;) {
    const missing = new Set<string>();
    const result = read((id) => {
      if (!found.has(id)) {
        missing.add(id);
      }
      return found.get(id) ?? null;
    });
    if (missing.size === 0) {
      return result;
    }
    const resolved = await resolve([...missing]);
    missing.forEach((id) => found.set(id, resolved[id] ?? null));
  }
}

async function offeredBy(filters: OfferFilters, { search }: SearchableSource): Promise<OfferedEntries> {
  const offered = await Promise.all(
    [...filters].map(async ([key, from]) => {
      const ids = (await search(from)).map(({ entry }) => entry.id);
      return [key, [...new Set(ids)].sort()] as const;
    }),
  );
  return Object.fromEntries(offered);
}

// Null for a plugin that does not want the offered entries. Twin of CharacterStepCheck, both run offered-entries-cases.json.
export async function askWithOfferedEntries(
  { manifest, pack }: PluginBundle,
  request: StepRequest,
  entries: RuleEntrySource | undefined,
  ask: (request: StepRequest) => Promise<StepOptions>,
): Promise<{ request: StepRequest; options: StepOptions } | null> {
  if (!manifest.offeredEntries) {
    return null;
  }
  const source = { ...packSource(pack), ...entries };
  const known = await readWithEntries(source, (find) => knownOfferFilters(pack, request, find));
  const first = { ...request, offered: await offeredBy(known, source) };
  const options = await ask(first);
  const answered = answeredOfferFilters(known, options);
  if (!answered) {
    return { request: first, options };
  }
  const second = { ...request, offered: await offeredBy(answered, source) };
  return { request: second, options: await ask(second) };
}
