import type { EntryRarity } from '../compendium/entry-rarity';
import type { EntryLabel } from '../compendium/use-entry-names';

export type LootItem = {
  key: string;
  entryId: string | null;
  text: string | null;
  name: string | null;
  rarity: EntryRarity | null;
};

export function labelledLoot(item: LootItem, labels: ReadonlyMap<string, EntryLabel>): LootItem {
  const label = item.entryId ? labels.get(item.entryId) : undefined;
  return label ? { ...item, name: label.name, rarity: label.rarity ?? null } : item;
}

export type SavedLoot = { readonly entryId: string | null | undefined; readonly text: string | null | undefined };

export function lootItemsOf(loot: readonly SavedLoot[]): LootItem[] {
  return loot.map(({ entryId, text }, index) => ({
    key: `saved-${index}`,
    entryId: entryId ?? null,
    text: text ?? null,
    name: null,
    rarity: null,
  }));
}
