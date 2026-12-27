import type { CharacterPlay, ContentsPart, Entry, Inventory } from '@lorewyrm/plugin-api';

import {
  freeId,
  idPrefix,
  type InventoryChanges,
  type InventoryContent,
  inventoryPatches,
  type InventoryRow,
  maxQuantity,
  removeRow,
  setQuantity,
  type UndoStates,
} from './inventory-rows';
import { mergePatch, type PatchOf, type PlayPatch } from './merge-patch';
import type { ShownItem } from './sheet-content';

type CurrentId = (id: string) => string;

type Added = { id: string; entry: string; quantity: number };

// What one of the entry holds, each part once and by its current id.
export function partsOf(entry: Entry | null, currentId: CurrentId): ContentsPart[] {
  const quantities = new Map<string, number>();
  for (const part of entry?.contents ?? []) {
    const id = currentId(part.entry);
    quantities.set(id, (quantities.get(id) ?? 0) + part.quantity);
  }
  return [...quantities].map(([id, quantity]) => ({ entry: id, quantity }));
}

function isPart(item: Inventory[string], entry: string, currentId: CurrentId) {
  return 'entry' in item && !item.note && currentId(item.entry) === entry;
}

function addedParts(items: readonly ShownItem[], parts: readonly ContentsPart[], currentId: CurrentId) {
  const taken = new Set(items.map(({ id }) => id));
  const changes: InventoryChanges = {};
  const added: Added[] = [];
  for (const { entry, quantity } of parts) {
    const owned = items.findLast(({ item }) => item.quantity < maxQuantity && isPart(item, entry, currentId));
    const raised = owned ? Math.min(quantity, maxQuantity - owned.quantity) : 0;
    if (owned) {
      changes[owned.id] = { quantity: owned.quantity + raised };
      added.push({ id: owned.id, entry, quantity: raised });
    }
    for (let left = quantity - raised; left > 0; left -= maxQuantity) {
      const id = freeId(idPrefix(entry), taken);
      const some = Math.min(left, maxQuantity);
      taken.add(id);
      changes[id] = { entry, quantity: some };
      added.push({ id, entry, quantity: some });
    }
  }
  return { changes, added };
}

// Takes the added quantities off what is carried now, first where they were added, so that changes in between survive.
function takenOff(inventory: Inventory, added: readonly Added[], currentId: CurrentId): InventoryChanges {
  const left = new Map(Object.entries(inventory).map(([id, item]) => [id, item.quantity]));
  const take = (id: string, entry: string, quantity: number) => {
    const item = inventory[id];
    const taken = item && isPart(item, entry, currentId) ? Math.min(quantity, left.get(id)!) : 0;
    if (taken > 0) {
      left.set(id, left.get(id)! - taken);
    }
    return quantity - taken;
  };
  const missing = added.map(({ id, entry, quantity }) => ({ entry, quantity: take(id, entry, quantity) }));
  const lastFirst = Object.keys(inventory).reverse();
  for (const { entry, quantity } of missing) {
    lastFirst.reduce((rest, id) => take(id, entry, rest), quantity);
  }
  return Object.fromEntries(
    [...left].flatMap(([id, quantity]) =>
      quantity === inventory[id]!.quantity ? [] : [[id, quantity > 0 ? { quantity } : null]],
    ),
  );
}

type Unpacking = {
  items: readonly ShownItem[];
  row: InventoryRow;
  currentId: CurrentId;
  states?: UndoStates;
};

// Replaces one pack of the row by its parts, in one patch.
export function unpackPatches(
  content: InventoryContent,
  { items, row, currentId, states }: Unpacking,
): { patch: PlayPatch; undoPatch: PatchOf } {
  const lock = { isLocked: false };
  const removal =
    row.quantity > 1 && (!row.isByCopy || row.isShared)
      ? setQuantity(items, row, row.quantity - 1, lock)
      : removeRow(items, row, lock);
  const { changes, added } = addedParts(items, partsOf(row.shown.entry, currentId), currentId);
  const { patch } = inventoryPatches(content, { ...removal, ...changes });
  const pack = inventoryPatches(content, removal, states);

  const undoPatch = (current: CharacterPlay): PlayPatch => {
    if (!current.inventory) {
      return {};
    }
    const off = takenOff(current.inventory, added, currentId);
    const restored = pack.undoPatch(mergePatch(current, { inventory: off }));
    return { ...restored, inventory: { ...off, ...(restored.inventory as InventoryChanges | undefined) } };
  };

  return { patch, undoPatch };
}
