import { type Entry, type LocalizedText, matchesFilter, type PluginPack } from '@lorewyrm/plugin-api';

import { byEntryId } from '../../compendium/by-entry-id';
import type { Locale } from '../../i18n/locale';
import { createRuleEntries, type RuleEntries } from './create-rule-entries';
import type { RuleEntry } from './rule-entry';

export type LocalEntries = { originalLanguage: string; entries: Entry[] };

type LocalRuleEntries = { pack: PluginPack; compendium: LocalEntries[]; locale: Locale };

// Why: mirrors LocalizedText.Resolve of the server.
function resolveText(text: LocalizedText, locale: Locale, originalLanguage: string): LocalizedText {
  const texts: Record<string, string> = Object.fromEntries(Object.entries(text).filter(([, value]) => value.trim()));
  const language =
    [locale, originalLanguage, 'en'].find((candidate) => texts[candidate]) ?? Object.keys(texts).sort()[0];
  const resolved = (language && texts[language]) || '';

  return { en: resolved, [locale]: resolved };
}

// Why: the server reads the variant of the primary source, where there is one.
function readEntry(entry: Entry, locale: Locale, originalLanguage: string): Entry {
  const variant = entry.variants?.find(({ source }) => source === entry.sources?.[0]?.source);
  const description = variant ? variant.description : entry.description;
  const summary = variant ? variant.summary : entry.summary;

  return {
    ...entry,
    name: resolveText(variant?.name ?? entry.name, locale, originalLanguage),
    description: description && resolveText(description, locale, originalLanguage),
    summary: summary && resolveText(summary, locale, originalLanguage),
    tags: entry.tags ?? [],
  };
}

export function createLocalRuleEntries({ pack, compendium, locale }: LocalRuleEntries): RuleEntries {
  const read = compendium.flatMap(({ originalLanguage, entries }) =>
    entries.map((entry) => readEntry(entry, locale, originalLanguage)),
  );
  const existing = new Set<string>([...pack.entries, ...read].map(({ id }) => id));
  const formerIds = ({ replaces = [] }: Entry) => replaces.filter((id) => !existing.has(id));
  const found: RuleEntry[] = [...new Map(read.map((entry) => [entry.id, entry])).values()].map((entry) => ({
    entry,
    isOpen: true,
    isInCompendium: true,
    replacedIds: formerIds(entry),
  }));
  const index = byEntryId(found, ({ entry, replacedIds }) => ({ id: entry.id, replacedIds }));
  const replaced = new Map(
    [...pack.entries, ...found.map(({ entry }) => entry)].flatMap((entry) =>
      formerIds(entry).map((former) => [former, entry.id] as const),
    ),
  );

  return createRuleEntries(
    pack,
    {
      byFilter: (filter) => Promise.resolve(found.filter(({ entry }) => matchesFilter(entry, filter))),
      byIds: (ids) => Promise.resolve(ids.flatMap((id) => index.get(id) ?? [])),
    },
    replaced,
  );
}
