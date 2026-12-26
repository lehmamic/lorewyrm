import type { CharacterPlay, Inventory, InventoryItem } from '@lorewyrm/plugin-api';

import { inversePatch, mergePatch, type PatchOf, type PlayPatch } from './merge-patch';
import { inventoryOf, type SheetContent, type ShownItem } from './sheet-content';

const sharedFromCopies = 5;
export const maxQuantity = 1_000_000;

export type InventoryRow = {
  key: string;
  group: string;
  shown: ShownItem;
  quantity: number;
  isEquipped: boolean | null;
  position: { index: number; total: number } | null;
  isShared: boolean;
  copy: number;
};

type ItemChange = { entry?: string; name?: string; quantity?: number; equipped?: boolean; note?: string };

export type InventoryChanges = Record<string, ItemChange | null>;

type Copies = { total: number; equipped: number[] };

type Group = Copies & { stored: [ShownItem, ...ShownItem[]] };

const refOf = (item: InventoryItem) => ('entry' in item ? ['entry', item.entry] : ['name', item.name]);

const groupKeyOf = (item: InventoryItem) => JSON.stringify([...refOf(item), item.note ?? '']);

function equippableGroups(items: readonly ShownItem[]): Map<string, Group> {
  const equippable = new Set(items.flatMap(({ item, isEquipped }) => (isEquipped !== null ? [groupKeyOf(item)] : [])));
  const takenSlots = new Set<string>();
  const groups = new Map<string, Group>();
  for (const shown of items) {
    const key = groupKeyOf(shown.item);
    if (!equippable.has(key)) {
      continue;
    }
    const known = groups.get(key);
    const group: Group = known ?? { stored: [shown], total: 0, equipped: [] };
    known?.stored.push(shown);
    if (shown.isEquipped && !(shown.slot && takenSlots.has(shown.slot))) {
      group.equipped.push(group.total);
      if (shown.slot) {
        takenSlots.add(shown.slot);
      }
    }
    group.total += shown.quantity;
    groups.set(key, group);
  }
  return groups;
}

function firstUnequipped(equipped: readonly number[]): number {
  let copy = 0;
  while (equipped.includes(copy)) {
    copy += 1;
  }
  return copy;
}

type PlacedRow = Omit<InventoryRow, 'position'>;

function copyRows(key: string, { stored, total, equipped }: Group): PlacedRow[] {
  const single = (copy: number, number: number): PlacedRow => ({
    key: `${key}:${number}`,
    group: key,
    shown: stored[0],
    quantity: 1,
    isEquipped: equipped.includes(copy),
    isShared: false,
    copy,
  });
  if (total < sharedFromCopies) {
    return Array.from({ length: total }, (_, copy) => single(copy, copy));
  }
  const rest = total - equipped.length;
  const shared: PlacedRow = {
    key: `${key}:rest`,
    group: key,
    shown: stored[0],
    quantity: rest,
    isEquipped: false,
    isShared: true,
    copy: firstUnequipped(equipped),
  };
  return [...equipped.map(single), ...(rest > 0 ? [shared] : [])];
}

export function inventoryRows(items: readonly ShownItem[]): InventoryRow[] {
  const groups = equippableGroups(items);
  const seen = new Map<string, number>();
  const rows = items.flatMap((shown): PlacedRow[] => {
    const key = groupKeyOf(shown.item);
    const group = groups.get(key);
    if (group) {
      return group.stored[0] === shown ? copyRows(key, group) : [];
    }
    const number = seen.get(key) ?? 0;
    seen.set(key, number + 1);
    const { quantity } = shown;
    return [{ key: `${key}:${number}`, group: key, shown, quantity, isEquipped: null, isShared: false, copy: 0 }];
  });

  const namesakes = new Map<string, PlacedRow[]>();
  for (const row of rows) {
    const ref = JSON.stringify(refOf(row.shown.item));
    namesakes.set(ref, [...(namesakes.get(ref) ?? []), row]);
  }
  return rows.map((row) => {
    const alike = namesakes.get(JSON.stringify(refOf(row.shown.item)))!;
    return { ...row, position: alike.length > 1 ? { index: alike.indexOf(row) + 1, total: alike.length } : null };
  });
}

function freeId(prefix: string, taken: ReadonlySet<string>): string {
  let number = 1;
  while (taken.has(`${prefix}-${number}`)) {
    number += 1;
  }
  return `${prefix}-${number}`;
}

const idPrefix = (entryId: string) => entryId.split(':').slice(1).join('-');

function storedForm({ total, equipped }: Copies): { quantity: number; isEquipped: boolean }[] {
  const starts = total === 0 ? [] : equipped[0] === 0 ? equipped : [0, ...equipped];
  return starts.flatMap((start, index) => {
    const quantity = (starts[index + 1] ?? total) - start;
    return Array.from({ length: Math.ceil(quantity / maxQuantity) }, (_, part) => ({
      quantity: Math.min(maxQuantity, quantity - part * maxQuantity),
      isEquipped: part === 0 && equipped.includes(start),
    }));
  });
}

type Write = { group: Group; wanted: Copies; taken: Set<string>; keepsEquipped?: boolean };

function changesOf({ group, wanted, taken, keepsEquipped }: Write): InventoryChanges {
  const { stored } = group;
  const { item } = stored[0];
  const segments = storedForm(wanted);
  const changes: InventoryChanges = {};
  const used = new Set<ShownItem>();
  let next = 0;
  segments.forEach(({ quantity, isEquipped }, index) => {
    const last = stored.length - (segments.length - index);
    const alike = keepsEquipped
      ? stored.findIndex((shown, at) => at >= next && at <= last && (shown.isEquipped === true) === isEquipped)
      : -1;
    const at = alike < 0 ? next : alike;
    next = at + 1;
    const shown = stored[at];
    if (!shown) {
      const id = freeId('entry' in item ? idPrefix(item.entry) : 'own', taken);
      taken.add(id);
      changes[id] = {
        ...('entry' in item ? { entry: item.entry } : { name: item.name }),
        ...(item.note !== undefined && { note: item.note }),
        quantity,
        equipped: isEquipped,
      };
      return;
    }
    used.add(shown);
    const change = {
      ...(shown.quantity !== quantity && { quantity }),
      ...((shown.isEquipped === true) !== isEquipped && { equipped: isEquipped }),
    };
    if (Object.keys(change).length > 0) {
      changes[shown.id] = change;
    }
  });
  for (const shown of stored) {
    if (!used.has(shown)) {
      changes[shown.id] = null;
    }
  }
  return changes;
}

const idsOf = (items: readonly ShownItem[]) => new Set(items.map(({ id }) => id));

export function equipRow(items: readonly ShownItem[], row: InventoryRow, isEquipped: boolean): InventoryChanges {
  if (row.isEquipped === null || row.isEquipped === isEquipped) {
    return {};
  }
  const groups = equippableGroups(items);
  const target = groups.get(groupKeyOf(row.shown.item))!;
  const { slot } = row.shown;
  const taken = idsOf(items);
  const touched = [...groups.values()].filter(
    (group) => group === target || (slot && group.stored.some((shown) => shown.slot === slot && shown.isEquipped)),
  );
  return Object.fromEntries(
    touched.flatMap((group) => {
      const others = slot ? [] : group.equipped.filter((copy) => copy !== row.copy);
      const equipped =
        group !== target ? [] : isEquipped ? [...others, row.copy].sort((left, right) => left - right) : others;
      return Object.entries(changesOf({ group, wanted: { total: group.total, equipped }, taken }));
    }),
  );
}

// Why: a locked character may not change an equipped state, so its ids keep theirs. Otherwise the order of the ids holds the rows in place.
type Lock = { isLocked: boolean };

export function removeRow(items: readonly ShownItem[], row: InventoryRow, { isLocked }: Lock): InventoryChanges {
  if (row.isEquipped === null) {
    return { [row.shown.id]: null };
  }
  const group = equippableGroups(items).get(groupKeyOf(row.shown.item))!;
  const wanted = row.isShared
    ? { total: group.equipped.length, equipped: group.equipped.map((_, index) => index) }
    : {
        total: group.total - 1,
        equipped: group.equipped.flatMap((copy) => (copy === row.copy ? [] : [copy > row.copy ? copy - 1 : copy])),
      };
  return changesOf({ group, wanted, taken: idsOf(items), keepsEquipped: isLocked });
}

export function setQuantity(
  items: readonly ShownItem[],
  row: InventoryRow,
  quantity: number,
  { isLocked }: Lock,
): InventoryChanges {
  if (quantity === row.quantity) {
    return {};
  }
  if (row.isEquipped === null) {
    return { [row.shown.id]: { quantity } };
  }
  if (!row.isShared) {
    return {};
  }
  const group = equippableGroups(items).get(groupKeyOf(row.shown.item))!;
  const wanted = {
    total: group.equipped.length + quantity,
    equipped: group.equipped.map((copy, index) => Math.min(copy, quantity + index)),
  };
  return changesOf({ group, wanted, taken: idsOf(items), keepsEquipped: isLocked });
}

export function addEntry(items: readonly ShownItem[], entryId: string): InventoryChanges {
  const owned = items.findLast(({ item }) => 'entry' in item && item.entry === entryId && !item.note);
  return owned && owned.quantity < maxQuantity
    ? { [owned.id]: { quantity: owned.quantity + 1 } }
    : { [freeId(idPrefix(entryId), idsOf(items))]: { entry: entryId, quantity: 1 } };
}

export function addOwnItem(items: readonly ShownItem[], name: string): InventoryChanges {
  return { [freeId('own', idsOf(items))]: { name: name.trim(), quantity: 1 } };
}

export function changesEquipment(changes: InventoryChanges): boolean {
  return Object.values(changes).some((change) => change !== null && ('entry' in change || 'equipped' in change));
}

function withoutSlot(item: InventoryItem): InventoryItem {
  const { slot: _slot, ...kept } = item as InventoryItem & { slot?: string };
  return kept as InventoryItem;
}

type InventoryContent = { character: SheetContent['character']; data: Pick<SheetContent['data'], 'stats'> };

type RemovedCopies = { template: InventoryItem; quantity: number; isEquipped: boolean };

function isSameItem(left: InventoryItem | undefined, right: InventoryItem | undefined): boolean {
  if (!left || !right) {
    return left === right;
  }
  const isEquipped = (item: InventoryItem) => 'equipped' in item && item.equipped === true;
  return (
    groupKeyOf(left) === groupKeyOf(right) && left.quantity === right.quantity && isEquipped(left) === isEquipped(right)
  );
}

function takeOff(inventory: Inventory): Inventory {
  return Object.fromEntries(
    Object.entries(inventory).map(([id, item]) => [
      id,
      'equipped' in item && item.equipped ? { ...item, equipped: false } : item,
    ]),
  );
}

function restoredItems({ template, quantity, isEquipped }: RemovedCopies, current: Inventory): InventoryChanges {
  const taken = new Set(Object.keys(current));
  const alike = isEquipped
    ? undefined
    : Object.entries(current).findLast(([, item]) => groupKeyOf(item) === groupKeyOf(template));
  const raised = alike ? Math.min(quantity, maxQuantity - alike[1].quantity) : 0;
  const segments = storedForm({ total: quantity - raised, equipped: isEquipped ? [0] : [] });
  return {
    ...(alike && raised > 0 && { [alike[0]]: { quantity: alike[1].quantity + raised } }),
    ...Object.fromEntries(
      segments.map((segment) => {
        const id = freeId('entry' in template ? idPrefix(template.entry) : 'own', taken);
        taken.add(id);
        const equipped = ('equipped' in template || isEquipped) && { equipped: segment.isEquipped };
        return [id, { ...template, quantity: segment.quantity, ...equipped }];
      }),
    ),
  };
}

export function inventoryPatches(
  { character, data }: InventoryContent,
  changes: InventoryChanges,
): { patch: PlayPatch; undoPatch: PatchOf } {
  const derived = data.stats.inventory ?? {};
  const inventory: Inventory = Object.fromEntries(
    Object.entries(inventoryOf(character, data.stats)).map(([id, item]) => [id, withoutSlot(item)]),
  );
  // Why: a character without a stored inventory shows its starting equipment, which the first change has to store whole.
  const stored = character.play?.inventory
    ? changes
    : {
        ...inventory,
        ...Object.fromEntries(
          Object.entries(changes).map(([id, change]) => [id, change && { ...inventory[id], ...change }]),
        ),
      };
  const patch = { inventory: stored };
  const changed = mergePatch({ inventory }, { inventory: changes }).inventory ?? {};
  const ids = Object.keys(changes);
  const slots = new Map(
    Object.values(derived).flatMap((item) =>
      'entry' in item && 'slot' in item && item.slot ? [[item.entry, item.slot] as const] : [],
    ),
  );

  const isEquipped = (items: Inventory, id: string) => {
    const item = items[id];
    const known = derived[id];
    return item !== undefined && ('equipped' in item ? item.equipped : known && 'equipped' in known && known.equipped);
  };
  const countIn = (items: Inventory) => ({
    quantity: ids.reduce((total, id) => total + (items[id]?.quantity ?? 0), 0),
    equipped: ids.filter((id) => isEquipped(items, id)).length,
  });

  const undoPatch = ({ inventory: current }: CharacterPlay): PlayPatch => {
    const template = ids.flatMap((id) => inventory[id] ?? [])[0];
    if (!current || !template) {
      return {};
    }
    const before = countIn(inventory);
    const after = countIn(changed);
    const wasEquipped = before.equipped > after.equipped;
    const slot = 'entry' in template ? slots.get(template.entry) : undefined;
    const isSlotTaken =
      slot !== undefined &&
      Object.entries(current).some(
        ([id, item]) =>
          'entry' in item &&
          slots.get(item.entry) === slot &&
          ('equipped' in item ? item.equipped : isSameItem(item, changed[id]) && isEquipped(changed, id)),
      );

    if (ids.every((id) => isSameItem(current[id], changed[id]))) {
      const restored = wasEquipped && isSlotTaken ? takeOff(inventory) : inventory;
      return {
        inventory: {
          ...inversePatch({ inventory: restored }, { inventory: changes }).inventory,
          ...Object.fromEntries(ids.filter((id) => !Object.hasOwn(inventory, id)).map((id) => [id, null])),
        },
      };
    }
    const removed = {
      template,
      quantity: before.quantity - after.quantity,
      isEquipped: wasEquipped && !isSlotTaken,
    };
    return { inventory: restoredItems(removed, current) };
  };

  return { patch, undoPatch };
}
