import type { LootItem } from '../loot/loot-item';
import type { HandedItem } from './handed-items';

export function lootItemsOfHanded(items: readonly HandedItem[], carriers: number | null): LootItem[] {
  return items.map(({ entryId, text, count }) => ({
    key: crypto.randomUUID(),
    entryId,
    text,
    name: null,
    rarity: entryId ? undefined : null,
    count,
    carriers,
  }));
}

// Takes out the last equal item of each, as the server does.
export function withoutLoot(loot: readonly LootItem[], removed: readonly LootItem[]): LootItem[] {
  return removed.reduce(
    (rest, { entryId, text, carriers }) => {
      const index = rest.findLastIndex(
        (item) => item.entryId === entryId && item.text === text && item.carriers === carriers,
      );
      return index < 0 ? rest : rest.toSpliced(index, 1);
    },
    [...loot],
  );
}
