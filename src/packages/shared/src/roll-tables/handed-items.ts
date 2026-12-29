import type { LocalizedText } from '@lorewyrm/plugin-api';

import type { EntryRarity } from '../compendium/entry-rarity';
import { countedName, maxCount, maxTextLength } from '../loot/loot-item';
import type { RolledResult } from './rolled-table';
import { openTableOf, type TableEntries } from './table-entry';

// One thing to hand over: an entry to link, or a text of its own.
export type HandedItem = { count: number; name: string } & (
  { entryId: string; text: null; rarity: EntryRarity | null } | { entryId: null; text: string }
);

export type HandOverTexts = {
  localize: (text: LocalizedText) => string;
  money: (amount: number, currency: string) => string;
};

type Found =
  | { kind: 'entry'; entryId: string; count: number; name: string; rarity: EntryRarity | null }
  | { kind: 'text'; text: string }
  | { kind: 'money'; amount: number; currency: string };

function foundIn(
  results: readonly RolledResult[],
  entries: TableEntries,
  localize: HandOverTexts['localize'],
): Found[] {
  return results.flatMap((result): Found[] => {
    switch (result.kind) {
      case 'text':
        return [{ kind: 'text', text: localize(result.text) }];
      case 'money':
        return [{ kind: 'money', amount: result.amount, currency: localize(result.currency) }];
      case 'entry': {
        const entry = entries.get(result.entryId);
        const name = entry?.name ?? result.entryId;
        // Why: the server refuses to add a locked entry by its id.
        return entry && !entry.restricted
          ? [{ kind: 'entry', entryId: result.entryId, count: result.count, name, rarity: entry.rarity }]
          : [{ kind: 'text', text: countedName(result.count, name) }];
      }
      case 'table': {
        const entry = entries.get(result.tableId);
        return openTableOf(entries, result.tableId)
          ? foundIn(result.results, entries, localize)
          : [{ kind: 'text', text: entry?.name ?? result.tableId }];
      }
    }
  });
}

export function handedItemsOf(
  results: readonly RolledResult[],
  entries: TableEntries,
  texts: HandOverTexts,
): HandedItem[] {
  const linked = new Map<string, { count: number; name: string; rarity: EntryRarity | null }>();
  const own = new Map<string, number>();
  const money = new Map<string, number>();
  const order: ({ entryId: string } | { text: string } | { currency: string })[] = [];

  for (const found of foundIn(results, entries, texts.localize)) {
    if (found.kind === 'entry') {
      const known = linked.get(found.entryId);
      if (!known) {
        order.push({ entryId: found.entryId });
      }
      linked.set(found.entryId, {
        name: found.name,
        rarity: found.rarity,
        count: (known?.count ?? 0) + found.count,
      });
    } else if (found.kind === 'money') {
      if (!money.has(found.currency)) {
        order.push({ currency: found.currency });
      }
      money.set(found.currency, (money.get(found.currency) ?? 0) + found.amount);
    } else {
      if (!own.has(found.text)) {
        order.push({ text: found.text });
      }
      own.set(found.text, (own.get(found.text) ?? 0) + 1);
    }
  }

  const textItem = (text: string): HandedItem => {
    const cut = text.slice(0, maxTextLength);
    return { entryId: null, text: cut, name: cut, count: 1 };
  };

  return order.map((key) => {
    if ('entryId' in key) {
      const { name, rarity, count } = linked.get(key.entryId)!;
      return { entryId: key.entryId, text: null, name, rarity, count: Math.min(count, maxCount) };
    }
    if ('currency' in key) {
      return textItem(texts.money(money.get(key.currency)!, key.currency));
    }
    return textItem(countedName(own.get(key.text)!, key.text));
  });
}
