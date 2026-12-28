import type { EntryRarity } from '../compendium/entry-rarity';
import type { EntryLabel } from '../compendium/use-entry-names';

export type LootItem = {
  key: string;
  entryId: string | null;
  text: string | null;
  name: string | null;
  rarity: EntryRarity | null;
  // How many of an encounter row have it, null is each of them
  carriers: number | null;
};

export function labelledLoot(item: LootItem, labels: ReadonlyMap<string, EntryLabel>): LootItem {
  const label = item.entryId ? labels.get(item.entryId) : undefined;
  return label ? { ...item, name: label.name, rarity: label.rarity ?? null } : item;
}

export type SavedLoot = {
  readonly entryId: string | null | undefined;
  readonly text: string | null | undefined;
  readonly carriers?: number | null;
};

export function lootItemsOf(loot: readonly SavedLoot[]): LootItem[] {
  return loot.map(({ entryId, text, carriers }, index) => ({
    key: `saved-${index}`,
    entryId: entryId ?? null,
    text: text ?? null,
    name: null,
    rarity: null,
    carriers: carriers ?? null,
  }));
}

export function shownCarriers({ carriers }: LootItem, quantity: number): number | null {
  return carriers === null ? null : Math.min(carriers, quantity);
}
