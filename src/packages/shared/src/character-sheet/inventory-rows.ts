import type { CharacterPlay, DerivedStats, Inventory, InventoryItem, ItemState } from '@lorewyrm/plugin-api';

import { groupKeyOf, inOrder, keptOrder, movedOrder, refOf, withFormerPlaces } from './inventory-order';
import { stateObstacle, statePlaces, statesOn } from './item-states';
import { inversePatch, mergePatch, type PatchOf, type PlayPatch } from './merge-patch';
import { inventoryOf, type ItemsContent, type ShownItem } from './sheet-content';

const sharedFromCopies = 5;
export const maxQuantity = 1_000_000;

export type InventoryRow = {
  key: string;
  group: string;
  shown: ShownItem;
  quantity: number;
  isEquipped: boolean | null;
  states: ReadonlySet<string>;
  position: { index: number; total: number } | null;
  isByCopy: boolean;
  isShared: boolean;
  copy: number;
};

type ItemChange = {
  entry?: string;
  name?: string;
  quantity?: number;
  equipped?: boolean;
  states?: Record<string, boolean>;
  note?: string;
  holds?: string | null;
};

export type InventoryChanges = Record<string, ItemChange | null>;

// A copy is marked as equipped, which no id of a state can name, and with each state that is on.
const equippedMark = Symbol('equipped');
type Mark = typeof equippedMark | string;
type Marks = ReadonlySet<Mark>;
type MarkedCopies = ReadonlyMap<number, Marks>;

type Copies = { total: number; marked: MarkedCopies };

type Group = Copies & { stored: [ShownItem, ...ShownItem[]] };

const noMarks: Marks = new Set();

const statesIn = (marks: Marks) => [...marks].filter((mark) => mark !== equippedMark);

const byCopyNumber = (marked: MarkedCopies) => [...marked].sort(([left], [right]) => left - right);

const canEquip = ({ stored }: Group) => stored.some(({ isEquipped }) => isEquipped !== null);

function marking(marked: MarkedCopies, copy: number, mark: Mark, isOn: boolean): MarkedCopies {
  const marks = new Set(marked.get(copy));
  if (isOn) {
    marks.add(mark);
  } else {
    marks.delete(mark);
  }
  const next = new Map(marked);
  if (marks.size > 0) {
    next.set(copy, marks);
  } else {
    next.delete(copy);
  }
  return next;
}

// Why: like the rules, the first equipped item of the stored inventory takes a slot, however the player orders the rows.
function slotWearers(items: readonly ShownItem[]): ReadonlyMap<string, ShownItem> {
  const wearers = new Map<string, ShownItem>();
  for (const shown of items) {
    const known = shown.slot && wearers.get(shown.slot);
    if (shown.slot && shown.isEquipped && !(known && known.inventoryIndex < shown.inventoryIndex)) {
      wearers.set(shown.slot, shown);
    }
  }
  return wearers;
}

// What can be equipped or offers a state is listed copy by copy.
function copyGroups(items: readonly ShownItem[]): Map<string, Group> {
  const byCopy = new Set(
    items.flatMap(({ item, isEquipped, states }) =>
      isEquipped !== null || states.length > 0 ? [groupKeyOf(item)] : [],
    ),
  );
  const wearers = slotWearers(items);
  const groups = new Map<string, Group & { marked: Map<number, Marks> }>();
  for (const shown of items) {
    const key = groupKeyOf(shown.item);
    if (!byCopy.has(key)) {
      continue;
    }
    const known = groups.get(key);
    const group = known ?? { stored: [shown], total: 0, marked: new Map<number, Marks>() };
    known?.stored.push(shown);
    const marks = new Set<Mark>(statesOn(shown.item));
    if (shown.isEquipped && (!shown.slot || wearers.get(shown.slot) === shown)) {
      marks.add(equippedMark);
    }
    if (marks.size > 0) {
      group.marked.set(group.total, marks);
    }
    group.total += shown.quantity;
    groups.set(key, group);
  }
  return groups;
}

function firstUnmarked(marked: MarkedCopies): number {
  let copy = 0;
  while (marked.has(copy)) {
    copy += 1;
  }
  return copy;
}

type PlacedRow = Omit<InventoryRow, 'position'>;

function copyRows(key: string, group: Group): PlacedRow[] {
  const { stored, total, marked } = group;
  const isEquippable = canEquip(group);
  const single = (copy: number, number: number): PlacedRow => {
    const marks = marked.get(copy) ?? noMarks;
    return {
      key: `${key}:${number}`,
      group: key,
      shown: stored[0],
      quantity: 1,
      isEquipped: isEquippable ? marks.has(equippedMark) : null,
      states: new Set(statesIn(marks)),
      isByCopy: true,
      isShared: false,
      copy,
    };
  };
  if (total < sharedFromCopies) {
    return Array.from({ length: total }, (_, copy) => single(copy, copy));
  }
  const rest = total - marked.size;
  const shared: PlacedRow = {
    key: `${key}:rest`,
    group: key,
    shown: stored[0],
    quantity: rest,
    isEquipped: isEquippable ? false : null,
    states: new Set(),
    isByCopy: true,
    isShared: true,
    copy: firstUnmarked(marked),
  };
  return [...byCopyNumber(marked).map(([copy], number) => single(copy, number)), ...(rest > 0 ? [shared] : [])];
}

export function inventoryRows(items: readonly ShownItem[]): InventoryRow[] {
  const groups = copyGroups(items);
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
    const states = new Set(statesOn(shown.item));
    const row = { key: `${key}:${number}`, group: key, shown, quantity, states, copy: 0 };
    return [{ ...row, isEquipped: null, isByCopy: false, isShared: false }];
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

export function freeId(prefix: string, taken: ReadonlySet<string>): string {
  let number = 1;
  while (taken.has(`${prefix}-${number}`)) {
    number += 1;
  }
  return `${prefix}-${number}`;
}

export const idPrefix = (entryId: string) => entryId.split(':').slice(1).join('-');

function storedForm({ total, marked }: Copies): { quantity: number; marks: Marks }[] {
  const starts = total === 0 ? [] : [...new Set([0, ...marked.keys()])].sort((left, right) => left - right);
  return starts.flatMap((start, index) => {
    const quantity = (starts[index + 1] ?? total) - start;
    return Array.from({ length: Math.ceil(quantity / maxQuantity) }, (_, part) => ({
      quantity: Math.min(maxQuantity, quantity - part * maxQuantity),
      marks: (part === 0 && marked.get(start)) || noMarks,
    }));
  });
}

const allOn = (states: readonly string[]) => Object.fromEntries(states.map((state) => [state, true]));

function hasMarks(shown: ShownItem, marks: Marks): boolean {
  const on = statesOn(shown.item);
  const wanted = statesIn(marks);
  return (
    (shown.isEquipped === true) === marks.has(equippedMark) &&
    on.length === wanted.length &&
    on.every((state) => marks.has(state))
  );
}

type Write = { group: Group; wanted: Copies; taken: Set<string>; keepsMarks?: boolean };

function changesOf({ group, wanted, taken, keepsMarks }: Write): InventoryChanges {
  const { stored } = group;
  const { item } = stored[0];
  const isEquippable = canEquip(group);
  const segments = storedForm(wanted);
  const changes: InventoryChanges = {};
  const used = new Set<ShownItem>();
  let next = 0;
  segments.forEach(({ quantity, marks }, index) => {
    const last = stored.length - (segments.length - index);
    const alike = keepsMarks ? stored.findIndex((shown, at) => at >= next && at <= last && hasMarks(shown, marks)) : -1;
    const at = alike < 0 ? next : alike;
    next = at + 1;
    const shown = stored[at];
    const isEquipped = marks.has(equippedMark);
    const states = statesIn(marks);
    if (!shown) {
      const id = freeId('entry' in item ? idPrefix(item.entry) : 'own', taken);
      taken.add(id);
      changes[id] = {
        ...('entry' in item ? { entry: item.entry } : { name: item.name }),
        ...(item.note !== undefined && { note: item.note }),
        quantity,
        ...(isEquippable && { equipped: isEquipped }),
        ...(states.length > 0 && { states: allOn(states) }),
      };
      return;
    }
    used.add(shown);
    const on = statesOn(shown.item);
    const switched = [
      ...on.filter((state) => !marks.has(state)).map((state) => [state, false] as const),
      ...states.filter((state) => !on.includes(state)).map((state) => [state, true] as const),
    ];
    const change = {
      ...(shown.quantity !== quantity && { quantity }),
      ...((shown.isEquipped === true) !== isEquipped && { equipped: isEquipped }),
      ...(switched.length > 0 && { states: Object.fromEntries(switched) }),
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

export type ReorderUnit = { key: string; ids: string[] };

// What moves as one: all copies of an item that is listed copy by copy, else the one stored item.
export function unitOf(items: readonly ShownItem[], { isByCopy, group, shown }: InventoryRow): ReorderUnit {
  return isByCopy
    ? { key: group, ids: items.flatMap(({ id, item }) => (groupKeyOf(item) === group ? [id] : [])) }
    : { key: shown.id, ids: [shown.id] };
}

type Move = { units: readonly ReorderUnit[]; from: number; to: number; order?: readonly string[] };

export function movedUnit(items: readonly ShownItem[], { units, from, to, order = [] }: Move): string[] {
  return movedOrder(
    [...new Set([...order, ...items.map(({ id }) => id)])],
    units.map(({ ids }) => ids),
    from,
    to,
  );
}

const idsOf = (items: readonly ShownItem[]) => new Set(items.map(({ id }) => id));

export function equipRow(items: readonly ShownItem[], row: InventoryRow, isEquipped: boolean): InventoryChanges {
  if (row.isEquipped === null || row.isEquipped === isEquipped) {
    return {};
  }
  const groups = copyGroups(items);
  const target = groups.get(row.group)!;
  const { slot } = row.shown;
  const taken = idsOf(items);
  const touched = [...groups.values()].filter(
    (group) => group === target || (slot && group.stored.some((shown) => shown.slot === slot && shown.isEquipped)),
  );
  return Object.fromEntries(
    touched.flatMap((group) => {
      const leaving = slot ? [...group.marked.keys()] : [row.copy];
      let marked = leaving.reduce((left, copy) => marking(left, copy, equippedMark, false), group.marked);
      if (group === target && isEquipped) {
        marked = marking(marked, row.copy, equippedMark, true);
      }
      return Object.entries(changesOf({ group, wanted: { total: group.total, marked }, taken }));
    }),
  );
}

export function stateRow(
  items: readonly ShownItem[],
  row: InventoryRow,
  state: string,
  isOn: boolean,
): InventoryChanges {
  if (!row.isByCopy || row.states.has(state) === isOn) {
    return {};
  }
  const group = copyGroups(items).get(row.group)!;
  const wanted = { total: group.total, marked: marking(group.marked, row.copy, state, isOn) };
  return changesOf({ group, wanted, taken: idsOf(items) });
}

// Why: a locked character may not change the marks of a copy, so its ids keep theirs. Else the order of the ids holds the rows.
type Lock = { isLocked: boolean };

export function removeRow(items: readonly ShownItem[], row: InventoryRow, { isLocked }: Lock): InventoryChanges {
  if (!row.isByCopy) {
    return { [row.shown.id]: null };
  }
  const group = copyGroups(items).get(row.group)!;
  const marked = byCopyNumber(group.marked);
  const wanted = row.isShared
    ? { total: marked.length, marked: new Map(marked.map(([, marks], index) => [index, marks])) }
    : {
        total: group.total - 1,
        marked: new Map(
          marked.flatMap(([copy, marks]) =>
            copy === row.copy ? [] : [[copy > row.copy ? copy - 1 : copy, marks] as const],
          ),
        ),
      };
  return changesOf({ group, wanted, taken: idsOf(items), keepsMarks: isLocked });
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
  if (!row.isByCopy) {
    return { [row.shown.id]: { quantity } };
  }
  if (!row.isShared) {
    return {};
  }
  const group = copyGroups(items).get(row.group)!;
  const marked = byCopyNumber(group.marked);
  const wanted = {
    total: marked.length + quantity,
    marked: new Map(marked.map(([copy, marks], index) => [Math.min(copy, quantity + index), marks])),
  };
  return changesOf({ group, wanted, taken: idsOf(items), keepsMarks: isLocked });
}

export function addEntry(
  items: readonly ShownItem[],
  entryId: string,
  quantity = 1,
  takenIds: readonly string[] = [],
): InventoryChanges {
  const owned = items.findLast(({ item }) => 'entry' in item && item.entry === entryId && !item.note && !item.holds);
  return owned && owned.quantity + quantity <= maxQuantity
    ? { [owned.id]: { quantity: owned.quantity + quantity } }
    : { [freeId(idPrefix(entryId), new Set([...idsOf(items), ...takenIds]))]: { entry: entryId, quantity } };
}

// Only one piece of a stack is written on, so the others keep what they hold
export function holdEntry(
  items: readonly ShownItem[],
  { id, item, quantity, isEquipped }: ShownItem,
  entryId: string | null,
): InventoryChanges {
  if (quantity <= 1) {
    return { [id]: { holds: entryId } };
  }
  const piece = freeId('entry' in item ? idPrefix(item.entry) : 'own', idsOf(items));
  return {
    [id]: { quantity: quantity - 1 },
    [piece]: {
      ...('entry' in item ? { entry: item.entry } : { name: item.name }),
      ...(item.note !== undefined && { note: item.note }),
      quantity: 1,
      ...(isEquipped !== null && { equipped: false }),
      ...(entryId !== null && { holds: entryId }),
    },
  };
}

export function addOwnItem(items: readonly ShownItem[], name: string, quantity = 1): InventoryChanges {
  return { [freeId('own', idsOf(items))]: { name: name.trim(), quantity } };
}

export function changesEquipment(changes: InventoryChanges): boolean {
  return Object.values(changes).some(
    (change) => change !== null && ('entry' in change || 'equipped' in change || 'states' in change),
  );
}

// What only deriveStats says is never stored.
function withoutDerived(item: InventoryItem): InventoryItem {
  const { slot: _slot, stateLocks: _locks, ...kept } = item as InventoryItem & { slot?: string; stateLocks?: unknown };
  return kept as InventoryItem;
}

export type InventoryContent = Pick<ItemsContent, 'character' | 'data'>;

type RemovedCopies = { template: InventoryItem; quantity: number; isEquipped: boolean; states: readonly string[] };

function isSameItem(left: InventoryItem | undefined, right: InventoryItem | undefined): boolean {
  if (!left || !right) {
    return left === right;
  }
  const isEquipped = (item: InventoryItem) => 'equipped' in item && item.equipped === true;
  const states = (item: InventoryItem) => JSON.stringify(statesOn(item).sort());
  return (
    groupKeyOf(left) === groupKeyOf(right) &&
    left.quantity === right.quantity &&
    isEquipped(left) === isEquipped(right) &&
    states(left) === states(right)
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

function restoredItems(
  { template, quantity, isEquipped, states }: RemovedCopies,
  current: Inventory,
  removedIds: readonly string[],
): InventoryChanges {
  const taken = new Set(Object.keys(current));
  const formerIds = removedIds.filter((id) => !taken.has(id));
  const alike =
    isEquipped || states.length > 0
      ? undefined
      : Object.entries(current).findLast(([, item]) => groupKeyOf(item) === groupKeyOf(template));
  const raised = alike ? Math.min(quantity, maxQuantity - alike[1].quantity) : 0;
  const marks = new Set<Mark>(states);
  if (isEquipped) {
    marks.add(equippedMark);
  }
  const marked = new Map(marks.size > 0 ? [[0, marks]] : []);
  const segments = storedForm({ total: quantity - raised, marked });
  const { states: _states, ...base } = template as InventoryItem & { states?: unknown };
  return {
    ...(alike && raised > 0 && { [alike[0]]: { quantity: alike[1].quantity + raised } }),
    ...Object.fromEntries(
      segments.map((segment) => {
        const id = formerIds.shift() ?? freeId('entry' in template ? idPrefix(template.entry) : 'own', taken);
        taken.add(id);
        const equipped = ('equipped' in template || isEquipped) && { equipped: segment.marks.has(equippedMark) };
        const on = statesIn(segment.marks);
        const switched = on.length > 0 && { states: allOn(on) };
        return [id, { ...base, quantity: segment.quantity, ...equipped, ...switched }];
      }),
    ),
  };
}

function orderPatch(
  order: readonly string[] | undefined,
  before: Inventory,
  after: Inventory,
  returned?: { ids: readonly string[]; former: readonly string[] },
): { inventoryOrder?: string[] } {
  if (!order) {
    return {};
  }
  const next = returned
    ? keptOrder({
        order: withFormerPlaces(order, returned.former, returned.ids),
        before,
        after,
        returning: new Set(returned.ids),
      })
    : keptOrder({ order, before, after });
  return next.join() === order.join() ? {} : { inventoryOrder: next };
}

export type UndoStates = { declared: ItemState; isLocked: boolean };

// Why: the server refuses to switch a state on without a place or with a lock, and the removed item would stay away.
function withPossibleStates(
  current: Inventory,
  changes: InventoryChanges,
  declared: ItemState,
  stats: DerivedStats,
): InventoryChanges {
  const { id: state } = declared;
  const known = new Map(
    Object.values(stats.inventory ?? {}).flatMap((item) => ('entry' in item ? [[item.entry, item] as const] : [])),
  );
  const entryOf = (item: InventoryItem) => ('entry' in item ? item.entry : '');
  const isOn = (item: InventoryItem | undefined) => statesOn(item).includes(state);
  const offers = (item: InventoryItem) => {
    const answered = known.get(entryOf(item));
    return !answered || ('states' in answered && state in (answered.states ?? {}));
  };
  const next = mergePatch({ inventory: current }, { inventory: changes }).inventory!;
  const possible = { ...changes };

  for (const id of Object.keys(changes)) {
    const item = next[id];
    if (!item || !isOn(item) || isOn(current[id])) {
      continue;
    }
    const entry = entryOf(item);
    const others = Object.entries(next).flatMap(([other, held]) => (other !== id && isOn(held) ? [held] : []));
    const alike = others.filter((held) => entryOf(held) === entry).length;
    // A state that only moves to another id is not switched on.
    if (alike < Object.values(current).filter((held) => isOn(held) && entryOf(held) === entry).length) {
      continue;
    }
    const answered = known.get(entry);
    const lock = answered && 'stateLocks' in answered ? answered.stateLocks?.[state] : undefined;
    const holders = { taken: others.filter(offers).length, alike };
    if (stateObstacle({ isOn: false, lock }, holders, declared, statePlaces(declared, stats))) {
      next[id] = { ...item, states: { [state]: false } } as InventoryItem;
      possible[id] = { ...possible[id], states: { ...possible[id]?.states, [state]: false } };
    }
  }
  return possible;
}

export function inventoryPatches(
  { character, data }: InventoryContent,
  changes: InventoryChanges,
  states?: UndoStates,
): { patch: PlayPatch; undoPatch: PatchOf } {
  const derived = data.stats.inventory ?? {};
  const inventory: Inventory = Object.fromEntries(
    Object.entries(inventoryOf(character, data.stats)).map(([id, item]) => [id, withoutDerived(item)]),
  );
  const changed = mergePatch({ inventory }, { inventory: changes }).inventory ?? {};
  // Why: a character without a stored inventory shows its starting equipment, which the first change has to store whole.
  const stored = character.play?.inventory
    ? changes
    : {
        ...inventory,
        ...Object.fromEntries(Object.entries(changes).map(([id, change]) => [id, change && changed[id]])),
      };
  const order = character.play?.inventoryOrder;
  const patch = { inventory: stored, ...orderPatch(order, inventory, changed) };
  const ids = Object.keys(changes);
  const former = inOrder(Object.keys(inventory), (id) => id, order);
  const removedIds = former.filter((id) => !changed[id]);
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
    states: ids.flatMap((id) => statesOn(items[id])),
  });

  const restoring = (current: Inventory): InventoryChanges => {
    const template = ids.flatMap((id) => inventory[id] ?? [])[0];
    if (!template) {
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
        ...(inversePatch({ inventory: restored }, { inventory: changes }).inventory as InventoryChanges),
        ...Object.fromEntries(ids.filter((id) => !Object.hasOwn(inventory, id)).map((id) => [id, null])),
      };
    }
    const countOf = (states: readonly string[], state: string) => states.filter((other) => other === state).length;
    const removed = {
      template,
      quantity: before.quantity - after.quantity,
      isEquipped: wasEquipped && !isSlotTaken,
      states: [...new Set(before.states)].filter(
        (state) => countOf(before.states, state) > countOf(after.states, state),
      ),
    };
    return restoredItems(removed, current, removedIds);
  };

  const undoPatch = ({ inventory: current, inventoryOrder }: CharacterPlay): PlayPatch => {
    if (!current) {
      return {};
    }
    const restored = restoring(current);
    if (Object.keys(restored).length === 0) {
      return {};
    }
    const isChecked = states && !states.isLocked;
    const inventory = isChecked ? withPossibleStates(current, restored, states.declared, data.stats) : restored;
    const after = mergePatch({ inventory: current }, { inventory }).inventory ?? {};
    return { inventory, ...orderPatch(inventoryOrder, current, after, { ids: removedIds, former }) };
  };

  return { patch, undoPatch };
}
