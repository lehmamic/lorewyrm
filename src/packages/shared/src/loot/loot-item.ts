import type { EntryRarity } from '../compendium/entry-rarity';
import type { EntryLabel } from '../compendium/use-entry-names';

export const maxCount = 10_000;
export const maxTextLength = 200;

export type LootItem = {
  key: string;
  entryId: string | null;
  text: string | null;
  name: string | null;
  // Undefined until the label of the entry is loaded
  rarity: EntryRarity | null | undefined;
  // How many of the entry one carrier has, 1 for a text
  count: number;
  // How many of an encounter row have it, null is each of them
  carriers: number | null;
};

export function countedName(count: number, name: string): string {
  return count > 1 ? `${count} \u00d7 ${name}` : name;
}

export function unlinkedLoot(item: LootItem, name: string): LootItem {
  const text = countedName(item.count, name).slice(0, maxTextLength);
  return { ...item, entryId: null, text, name: null, rarity: null, count: 1 };
}

export function labelledLoot(item: LootItem, labels: ReadonlyMap<string, EntryLabel>): LootItem {
  const label = item.entryId ? labels.get(item.entryId) : undefined;
  return label ? { ...item, name: label.name, rarity: label.rarity ?? null } : item;
}

export type SavedLoot = {
  readonly entryId: string | null | undefined;
  readonly text: string | null | undefined;
  readonly count: number;
  readonly carriers?: number | null;
};

export function lootItemsOf(loot: readonly SavedLoot[]): LootItem[] {
  return loot.map(({ entryId, text, count, carriers }, index) => ({
    key: `saved-${index}`,
    entryId: entryId ?? null,
    text: text ?? null,
    name: null,
    rarity: entryId ? undefined : null,
    count,
    carriers: carriers ?? null,
  }));
}

export function shownCarriers({ carriers }: LootItem, quantity: number): number | null {
  return carriers === null ? null : Math.min(carriers, quantity);
}

// The key of an item changes when it is saved, so its content tells the rows of an editor apart.
export function lootRowsOf(items: readonly LootItem[]): { rowKey: string; item: LootItem }[] {
  const seen = new Map<string, number>();

  return items.map((item) => {
    const content = item.entryId ?? item.text ?? '';
    const count = seen.get(content) ?? 0;
    seen.set(content, count + 1);
    return { rowKey: `${content}:${count}`, item };
  });
}
