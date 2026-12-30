import type { LocalizedText, TurnResult } from '@lorewyrm/plugin-api';

import { loadTableEntries } from '../../roll-tables/load-table-entries';
import type { RolledResult } from '../../roll-tables/rolled-table';
import { openTableOf, type TableEntries, type TableEntry } from '../../roll-tables/table-entry';
import type { RuleEntries } from '../../rule-engine/rule-entries/create-rule-entries';
import type { RuleEntry } from '../../rule-engine/rule-entries/rule-entry';

export const maxResults = 100;

const toTableEntry = ({ entry, isOpen, replacedIds = [] }: RuleEntry, locale: string): TableEntry => ({
  id: entry.id,
  replacedIds,
  name: (entry.name as Record<string, string>)[locale] ?? entry.name.en,
  rarity: null,
  restricted: !isOpen,
  table: entry.rollTable ?? null,
});

export function loadEventEntries(ids: readonly string[], entries: RuleEntries, locale: string): Promise<TableEntries> {
  return loadTableEntries(ids, async (chunk) => {
    await entries.load(chunk);
    return chunk.flatMap((id) => {
      const found = entries.find(id);
      return found ? [toTableEntry(found, locale)] : [];
    });
  });
}

export function mapText(text: LocalizedText, change: (text: string) => string): LocalizedText {
  return Object.fromEntries(Object.entries(text).map(([locale, one]) => [locale, change(one)])) as LocalizedText;
}

// Money of a table has no coin of the character, so it is noted as a text. So is a locked entry, which has no page to open.
export function turnResultsOf(
  results: readonly RolledResult[],
  entries: TableEntries,
  nameOf: (id: string) => LocalizedText,
): TurnResult[] {
  return results
    .flatMap((result): TurnResult[] => {
      switch (result.kind) {
        case 'text':
          return [{ text: result.text }];
        case 'money':
          return [{ text: mapText(result.currency, (currency) => `${result.amount} ${currency}`) }];
        case 'entry': {
          const entry = entries.get(result.entryId);
          return entry && !entry.restricted
            ? [{ entry: result.entryId, count: result.count }]
            : [{ text: mapText(nameOf(result.entryId), (name) => `${result.count} × ${name}`) }];
        }
        case 'table':
          return openTableOf(entries, result.tableId)
            ? turnResultsOf(result.results, entries, nameOf)
            : [{ text: nameOf(result.tableId) }];
      }
    })
    .slice(0, maxResults);
}
