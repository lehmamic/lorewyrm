export type LootItem = {
  key: string;
  entryId: string | null;
  text: string | null;
  name: string | null;
};

export type SavedLoot = { readonly entryId: string | null | undefined; readonly text: string | null | undefined };

export function lootItemsOf(loot: readonly SavedLoot[]): LootItem[] {
  return loot.map(({ entryId, text }, index) => ({
    key: `saved-${index}`,
    entryId: entryId ?? null,
    text: text ?? null,
    name: null,
  }));
}
