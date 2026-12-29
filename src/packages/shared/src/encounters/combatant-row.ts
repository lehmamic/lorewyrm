import { type LootItem, lootItemsOf, type SavedLoot } from '../loot/loot-item';
import { type StatblockSource, StatblockSourceKind } from '../statblocks/statblock-source';
import { CombatantSide } from './combatant-side';

export type CombatantRow = {
  id: string | null;
  name: string;
  entryId: string | null;
  statblockId: string | null;
  npcId: string | null;
  side: CombatantSide;
  quantity: number;
  loot: readonly LootItem[];
};

export type SavedCombatant = {
  readonly id: string;
  readonly name: string;
  readonly entryId: string | null | undefined;
  readonly statblockId: string | null | undefined;
  readonly npcId: string | null | undefined;
  readonly side: string;
  readonly quantity: number;
  readonly loot: readonly SavedLoot[];
};

export function combatantRowsOf(combatants: readonly SavedCombatant[]): CombatantRow[] {
  return combatants.map(({ id, name, entryId, statblockId, npcId, side, quantity, loot }) => ({
    id,
    name,
    entryId: entryId ?? null,
    statblockId: statblockId ?? null,
    npcId: npcId ?? null,
    side: side === CombatantSide.Ally ? CombatantSide.Ally : CombatantSide.Enemy,
    quantity,
    loot: lootItemsOf(loot),
  }));
}

export function newCombatantRow({ kind, id, name }: StatblockSource): CombatantRow {
  return {
    id: null,
    name,
    entryId: kind === StatblockSourceKind.Entry ? id : null,
    statblockId: kind === StatblockSourceKind.Statblock ? id : null,
    npcId: kind === StatblockSourceKind.Npc ? id : null,
    side: kind === StatblockSourceKind.Npc ? CombatantSide.Ally : CombatantSide.Enemy,
    quantity: 1,
    loot: [],
  };
}

// Zero says each of them, null would keep what is saved.
export function combatantInputOf({ loot, ...row }: CombatantRow) {
  return {
    ...row,
    loot: loot.map(({ entryId, text, count, carriers }) => ({ entryId, text, count, carriers: carriers ?? 0 })),
  };
}

export function withStableKeys<T extends CombatantRow>(rows: readonly T[]): { key: string; row: T }[] {
  const seen = new Map<string, number>();

  return rows.map((row) => {
    const source = row.entryId ?? row.statblockId ?? row.npcId ?? '';
    const count = seen.get(source) ?? 0;
    seen.set(source, count + 1);
    return { key: `${source}:${count}`, row };
  });
}
