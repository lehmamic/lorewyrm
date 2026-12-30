import { describe, expect, it } from 'vitest';

import type { CharacterPlay, DerivedStats, Inventory, InventoryItem } from '@lorewyrm/plugin-api';

import { packFind } from '../rule-engine/pack-find';
import {
  addEntry,
  addOwnItem,
  equipRow,
  type InventoryChanges,
  inventoryPatches,
  inventoryRows,
  movedUnit,
  removeRow,
  setQuantity,
  unitOf,
} from './inventory-rows';
import { mergePatch, type PatchOf } from './merge-patch';
import { type SheetContent, shownItems } from './sheet-content';

const hook = 'demo:weapon:hook';
const rope = 'demo:item:rope';
const lamp = 'demo:item:lamp';

const of = (entry: string, quantity = 1, equipped?: boolean) =>
  ({ entry, quantity, ...(equipped !== undefined && { equipped }) }) as InventoryItem;

function statsFor(inventory: Inventory): DerivedStats {
  return {
    values: {},
    inventory: Object.fromEntries(
      Object.entries(inventory).map(([id, item]) => [
        id,
        'entry' in item && item.entry === hook
          ? { ...item, equipped: 'equipped' in item && item.equipped === true }
          : item,
      ]),
    ),
  };
}

function contentOf(play: CharacterPlay, starting: Inventory = {}): SheetContent {
  return {
    character: { systemId: 'demo', level: 1, values: {}, choices: {}, entries: [], play },
    data: { stats: statsFor(play.inventory ?? starting), rolls: [], hasFailed: false },
    find: packFind(() => null, {}),
  };
}

type Changes = (items: ReturnType<typeof shownItems>) => InventoryChanges;

function changed(play: CharacterPlay, changes: Changes, starting?: Inventory) {
  const content = contentOf(play, starting);
  const { patch, undoPatch } = inventoryPatches(content, changes(shownItems(content)));
  return { play: mergePatch(play, patch), patch, undoPatch };
}

const undone = (play: CharacterPlay, undoPatch: PatchOf) => mergePatch(play, undoPatch(play));

const names = (play: CharacterPlay) =>
  shownItems(contentOf(play)).map(({ id, item }) => `${id}:${'entry' in item ? item.entry.split(':')[2] : item.name}`);

const remove = (id: string): Changes => {
  return (items) =>
    removeRow(
      items,
      inventoryRows(items).find(({ shown }) => shown.id === id)!,
      { isLocked: false },
    );
};

const add =
  (entry: string): Changes =>
  (items) =>
    addEntry(items, entry);

const bag: CharacterPlay = {
  inventory: { 'item-rope-1': of(rope, 2), 'item-lamp-1': of(lamp), 'own-1': { name: 'Map', quantity: 1 } },
  inventoryOrder: ['own-1', 'item-rope-1', 'item-lamp-1'],
};

describe('the order of the inventory', () => {
  it('shows the named ids first and the others as the inventory has them', () => {
    const play = { ...bag, inventoryOrder: ['gone', 'item-lamp-1'] };

    expect(names(play)).toEqual(['item-lamp-1:lamp', 'item-rope-1:rope', 'own-1:Map']);
  });

  it('keeps ids that look like numbers in their place', () => {
    const play = { inventory: { b: of(rope), 1: of(lamp) }, inventoryOrder: ['b', '1'] };

    expect(names(play)).toEqual(['b:rope', '1:lamp']);
  });

  it('keeps the order for a new quantity and puts a new item last', () => {
    const more = changed(bag, (items) => setQuantity(items, inventoryRows(items)[1]!, 9, { isLocked: false }));
    expect(more.patch).not.toHaveProperty('inventoryOrder');

    const added = changed(more.play, (items) => addOwnItem(items, 'Bell'));
    expect(names(added.play)).toEqual(['own-1:Map', 'item-rope-1:rope', 'item-lamp-1:lamp', 'own-2:Bell']);
  });

  it('puts another own item last, also with a name that is carried', () => {
    const added = changed(bag, (items) => addOwnItem(items, 'Map'));

    expect(names(added.play)).toEqual(['own-1:Map', 'item-rope-1:rope', 'item-lamp-1:lamp', 'own-2:Map']);
  });

  it('puts a new copy behind its siblings', () => {
    const play: CharacterPlay = { inventory: { a: of(hook, 2, false), r: of(rope) }, inventoryOrder: ['a', 'r'] };

    const equipped = changed(play, (items) => equipRow(items, inventoryRows(items)[1]!, true));

    expect(names(equipped.play)).toEqual(['a:hook', 'weapon-hook-1:hook', 'r:rope']);
  });

  it('puts a new item last although it takes the id of a removed one', () => {
    const removed = changed(bag, remove('own-1')).play;
    expect(removed.inventoryOrder).toEqual(bag.inventoryOrder);

    const added = changed(removed, (items) => addOwnItem(items, 'Bell')).play;

    expect(names(added)).toEqual(['item-rope-1:rope', 'item-lamp-1:lamp', 'own-1:Bell']);
  });

  it('gives a removed item its place back with undo', () => {
    const removed = changed(bag, remove('item-rope-1'));

    expect(names(undone(removed.play, removed.undoPatch))).toEqual(names(bag));
  });

  it('gives the place back after another change in between', () => {
    const removed = changed(bag, remove('item-rope-1'));
    const added = changed(removed.play, add(hook)).play;

    expect(names(undone(added, removed.undoPatch))).toEqual([...names(bag), 'weapon-hook-1:hook']);
  });

  it.each([
    ['the first removal first', [0, 1]],
    ['the last removal first', [1, 0]],
  ])('brings two removed items back to their places, %s', (_, order) => {
    const first = changed(bag, remove('own-1'));
    const second = changed(first.play, remove('item-rope-1'));
    const undos = [first.undoPatch, second.undoPatch];

    const restored = order.reduce((play, index) => undone(play, undos[index]!), second.play);

    expect(names(restored)).toEqual(names(bag));
  });

  it('gives the place back when the first of several copies was removed and another added', () => {
    const play: CharacterPlay = {
      inventory: { a: of(hook, 1, true), b: of(hook, 1, false), r: of(rope) },
      inventoryOrder: ['r', 'a', 'b'],
    };
    const removed = changed(play, (items) => removeRow(items, inventoryRows(items)[1]!, { isLocked: true }));

    expect(names(undone(removed.play, removed.undoPatch))).toEqual(['r:rope', 'a:hook', 'b:hook']);
  });

  it('writes no order without a stored one and never the starting equipment', () => {
    const starting = { 'item-rope-1': of(rope) };
    const { patch } = changed({ inventoryOrder: ['item-rope-1'] }, add(lamp), starting);

    expect(patch).not.toHaveProperty('inventoryOrder');
    expect(changed({ inventory: starting }, add(lamp)).patch).not.toHaveProperty('inventoryOrder');
  });

  it('moves a unit among the places of its ids', () => {
    const play: CharacterPlay = {
      inventory: { a: of(hook, 1, false), note: { name: 'Map', quantity: 1 }, r: of(rope), b: of(hook, 1, false) },
    };
    const items = shownItems(contentOf(play));
    const equipment = inventoryRows(items).filter(({ shown }) => 'entry' in shown.item);
    const units = [...new Map(equipment.map((row) => [unitOf(items, row).key, unitOf(items, row)])).values()];

    expect(units.map(({ ids }) => ids)).toEqual([['a', 'b'], ['r']]);
    expect(movedUnit(items, { units, from: 0, to: 1 })).toEqual(['r', 'note', 'a', 'b']);
  });

  it.each([
    ['a stored order', { inventoryOrder: ['x', 'y', 'z'] }],
    ['the first move of the character', {}],
  ])('gives a removed item its place back after another one was moved, with %s', (_, stored) => {
    const play: CharacterPlay = {
      inventory: { x: of(rope), y: of(lamp), z: { name: 'Map', quantity: 1 } },
      ...stored,
    };
    const removed = changed(play, remove('x'));
    const items = shownItems(contentOf(removed.play));
    const units = inventoryRows(items).map((row) => unitOf(items, row));
    const inventoryOrder = movedUnit(items, { units, from: 0, to: 1, order: removed.play.inventoryOrder });

    expect(names(undone({ ...removed.play, inventoryOrder }, removed.undoPatch))).toEqual([
      'x:rope',
      'z:Map',
      'y:lamp',
    ]);
  });

  it('shows the item that the rules count in a slot, however the player orders the rows', () => {
    const inventory = { a: of(hook, 1, true), b: of(lamp, 1, true) };
    const content = contentOf({ inventory, inventoryOrder: ['b', 'a'] });
    const stats = {
      values: {},
      inventory: { a: { ...inventory.a, slot: 'hand' }, b: { ...inventory.b, slot: 'hand' } },
    };
    const rows = inventoryRows(shownItems({ ...content, data: { ...content.data, stats: stats as DerivedStats } }));

    expect(rows.map(({ shown, isEquipped }) => [shown.id, isEquipped])).toEqual([
      ['b', false],
      ['a', true],
    ]);
  });
});
