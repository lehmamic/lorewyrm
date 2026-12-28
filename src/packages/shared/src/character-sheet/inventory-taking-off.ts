import type { CharacterPlay, Inventory } from '@lorewyrm/plugin-api';

import { type InventoryChanges, type InventoryContent, inventoryPatches } from './inventory-rows';
import { statesOn } from './item-states';
import type { PatchOf, PlayPatch } from './merge-patch';
import { inventoryOf } from './sheet-content';

export type CurrentId = (id: string) => string;

export type Added = { id: string; quantity: number } & ({ entry: string } | { name: string });

type AddedItem = Pick<Added, 'quantity'> & ({ entry: string } | { name: string });

export function isPart(item: Inventory[string], part: { entry: string } | { name: string }, currentId: CurrentId) {
  if (item.note) {
    return false;
  }
  return 'entry' in part
    ? 'entry' in item && currentId(item.entry) === part.entry
    : 'name' in item && item.name === part.name;
}

const isMarked = (item: Inventory[string]) =>
  ('equipped' in item && item.equipped === true) || statesOn(item).length > 0;

// Takes from what is carried now, so that changes in between survive, and an equipped copy or one with a state last.
export function takenOff(inventory: Inventory, added: readonly Added[], currentId: CurrentId): InventoryChanges {
  const left = new Map(Object.entries(inventory).map(([id, item]) => [id, item.quantity]));
  const take = (id: string, part: AddedItem, keepsMarked: boolean) => {
    const item = inventory[id];
    const kept = keepsMarked && item && isMarked(item) ? 1 : 0;
    const taken =
      item && isPart(item, part, currentId) ? Math.max(0, Math.min(part.quantity, left.get(id)! - kept)) : 0;
    if (taken > 0) {
      left.set(id, left.get(id)! - taken);
    }
    return part.quantity - taken;
  };
  const lastFirst = Object.keys(inventory).reverse();
  const takeFrom = (ids: readonly string[], part: AddedItem, keepsMarked: boolean): AddedItem => ({
    ...part,
    quantity: ids.reduce((rest, id) => take(id, { ...part, quantity: rest }, keepsMarked), part.quantity),
  });
  added
    .map((one) => takeFrom([one.id], one, true))
    .map((one) => takeFrom(lastFirst, one, true))
    .forEach((one) => takeFrom(lastFirst, one, false));
  return Object.fromEntries(
    [...left].flatMap(([id, quantity]) =>
      quantity === inventory[id]!.quantity ? [] : [[id, quantity > 0 ? { quantity } : null]],
    ),
  );
}

// For changes that only add. The undo takes the added pieces out again and leaves everything else.
export function addingPatches(
  content: InventoryContent,
  changes: InventoryChanges,
): { patch: PlayPatch; undoPatch: PatchOf } {
  const before = inventoryOf(content.character, content.data.stats);
  const added = Object.entries(changes).flatMap(([id, change]): Added[] => {
    const item = { ...before[id], ...change };
    const quantity = (item.quantity ?? 0) - (before[id]?.quantity ?? 0);
    return 'entry' in item && item.entry
      ? [{ id, entry: item.entry, quantity }]
      : 'name' in item && item.name
        ? [{ id, name: item.name, quantity }]
        : [];
  });

  const undoPatch = ({ inventory }: CharacterPlay): PlayPatch => {
    const off = inventory ? takenOff(inventory, added, (id) => id) : {};
    return Object.keys(off).length > 0 ? { inventory: off } : {};
  };

  return { patch: inventoryPatches(content, changes).patch, undoPatch };
}
