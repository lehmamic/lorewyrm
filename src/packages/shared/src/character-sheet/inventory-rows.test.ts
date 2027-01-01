import { describe, expect, it } from 'vitest';

import type { CharacterPlay, DerivedStats, Inventory, InventoryItem } from '@lorewyrm/plugin-api';

import { packFind } from '../rule-engine/pack-find';
import {
  addEntry,
  addOwnItem,
  changesEquipment,
  equipRow,
  holdEntry,
  type InventoryChanges,
  inventoryPatches,
  type InventoryRow,
  inventoryRows,
  removeRow,
  setQuantity,
  stateRow,
} from './inventory-rows';
import { stateObstacle } from './item-states';
import { mergePatch, type PatchOf } from './merge-patch';
import { type SheetContent, shownItems } from './sheet-content';

const equippable: Record<string, { slot?: string }> = {
  'demo:armor:coat': { slot: 'armor' },
  'demo:armor:mail': { slot: 'armor' },
  'demo:weapon:hook': {},
};

const coat = 'demo:armor:coat';
const mail = 'demo:armor:mail';
const hook = 'demo:weapon:hook';
const rope = 'demo:item:rope';

const of = (entry: string, quantity = 1, equipped?: boolean, note?: string) =>
  ({ entry, quantity, ...(equipped !== undefined && { equipped }), ...(note && { note }) }) as InventoryItem;

function statsFor(inventory: Inventory): DerivedStats {
  return {
    values: {},
    inventory: Object.fromEntries(
      Object.entries(inventory).map(([id, item]) => {
        const known = 'entry' in item ? equippable[item.entry] : undefined;
        return [id, known ? { ...item, equipped: 'equipped' in item && item.equipped === true, ...known } : item];
      }),
    ),
  };
}

function sheet(play: CharacterPlay, stats: DerivedStats): SheetContent {
  return {
    character: { systemId: 'demo', level: 1, values: {}, choices: {}, entries: [], play },
    data: { stats, rolls: [], hasFailed: false },
    find: packFind(() => null, {}),
  };
}

const contentOf = (inventory: Inventory) => sheet({ inventory }, statsFor(inventory));

const itemsOf = (inventory: Inventory) => shownItems(contentOf(inventory));

const rowsOf = (inventory: Inventory) => inventoryRows(itemsOf(inventory));

function apply(inventory: Inventory, changes: InventoryChanges): Inventory {
  return mergePatch({ inventory }, inventoryPatches(contentOf(inventory), changes).patch).inventory!;
}

const undone = (current: CharacterPlay, undoPatch: PatchOf) => mergePatch(current, undoPatch(current));

const nameOf = ({ item }: Pick<InventoryRow['shown'], 'item'>) =>
  'entry' in item ? item.entry.split(':')[2]! : item.name;

const text = ({ shown, isEquipped, quantity, isShared }: InventoryRow) =>
  `${nameOf(shown)}${isEquipped === null ? '' : isEquipped ? ' +' : ' -'}${quantity > 1 || isShared ? ` ×${quantity}` : ''}`;

const shown = (inventory: Inventory) => rowsOf(inventory).map(text);

const equip = (inventory: Inventory, row: number, isEquipped = true) =>
  apply(inventory, equipRow(itemsOf(inventory), rowsOf(inventory)[row]!, isEquipped));

const unlocked = { isLocked: false };
const locked = { isLocked: true };

const remove = (inventory: Inventory, row: number) =>
  apply(inventory, removeRow(itemsOf(inventory), rowsOf(inventory)[row]!, unlocked));

const count = (inventory: Inventory, row: number, quantity: number) =>
  apply(inventory, setQuantity(itemsOf(inventory), rowsOf(inventory)[row]!, quantity, unlocked));

describe('inventoryRows', () => {
  it.each<[string, Inventory, string[]]>([
    ['one of two equal items as equipped', { a: of(coat, 2, true) }, ['coat +', 'coat -']],
    [
      'copies of several stored items together at the place of the first',
      { a: of(hook, 1, false), r: of(rope, 3), b: of(hook, 2, true) },
      ['hook -', 'hook +', 'hook -', 'rope ×3'],
    ],
    ['four copies one by one', { a: of(hook, 4, true) }, ['hook +', 'hook -', 'hook -', 'hook -']],
    ['five copies with a shared rest', { a: of(hook, 5, true) }, ['hook +', 'hook - ×4']],
    [
      'five equipped copies without a rest',
      Object.fromEntries([...'abcde'].map((id) => [id, of(hook, 1, true)])),
      Array(5).fill('hook +'),
    ],
    ['only the first of a slot as equipped', { a: of(coat, 1, true), b: of(mail, 1, true) }, ['coat +', 'mail -']],
    ['another note apart', { a: of(hook, 1, true), b: of(hook, 1, false, 'bent') }, ['hook +', 'hook -']],
    ['what cannot be equipped per stored item', { a: of(rope, 2), b: of(rope) }, ['rope ×2', 'rope']],
    ['a huge quantity', { a: of(hook, 1_000_000, true) }, ['hook +', 'hook - ×999999']],
  ])('shows %s', (_, inventory, expected) => {
    expect(shown(inventory)).toEqual(expected);
  });

  it('keys rows without stored ids and numbers the ones of the same name', () => {
    const rows = rowsOf({ a: of(hook, 2, true), r: of(rope), b: of(hook, 1, false, 'bent') });
    const renamed = rowsOf({ x: of(hook, 2, false), y: of(rope), z: of(hook, 1, false, 'bent') });

    expect(rows.map(({ key }) => key)).toEqual(renamed.map(({ key }) => key));
    expect(new Set(rows.map(({ key }) => key)).size).toBe(4);
    expect(rows.map(({ position }) => position && `${position.index}/${position.total}`)).toEqual([
      '1/3',
      '2/3',
      null,
      '3/3',
    ]);
  });

  it('keeps copies apart that hold different entries', () => {
    const rows = rowsOf({
      a: { ...of(hook, 1, true), holds: 'test:tune:ebb' },
      b: { ...of(hook), holds: 'test:tune:mist' },
    });

    expect(new Set(rows.map(({ group }) => group)).size).toBe(2);
  });

  it('keeps two stored items of one entry that cannot be equipped apart', () => {
    const keys = rowsOf({ a: of(rope), b: of(rope) }).map(({ key }) => key);

    expect(new Set(keys).size).toBe(2);
  });
});

describe('equipRow', () => {
  it.each([0, 1, 2, 3])('equips and takes off copy %i without moving a row', (copy) => {
    const inventory = { a: of(hook, 4) };
    const equipped = equip(inventory, copy);

    expect(shown(equipped)).toEqual([0, 1, 2, 3].map((index) => (index === copy ? 'hook +' : 'hook -')));
    expect(rowsOf(equipped).map(({ key }) => key)).toEqual(rowsOf(inventory).map(({ key }) => key));
    expect(shown(equip(equipped, copy, false))).toEqual(Array(4).fill('hook -'));
  });

  it.each<[string, Inventory, number, string[]]>([
    ['within one entry', { a: of(coat, 2, true) }, 1, ['coat -', 'coat +']],
    ['between entries', { a: of(coat, 1, true), b: of(mail) }, 1, ['coat -', 'mail +']],
    ['from two stored as equipped', { a: of(coat, 1, true), b: of(mail, 2, true) }, 2, ['coat -', 'mail -', 'mail +']],
  ])('exchanges in a slot %s', (_, inventory, row, expected) => {
    expect(shown(equip(inventory, row))).toEqual(expected);
  });

  it('lets the next stored one of a slot count when the counted one goes, as the plugin does', () => {
    expect(shown(remove({ a: of(coat, 1, true), b: of(mail, 1, true) }, 0))).toEqual(['mail +']);
  });

  it('takes off everything of the slot, also what did not count', () => {
    const inventory = equip({ a: of(coat, 1, true), b: of(mail, 1, true) }, 0, false);

    expect(shown(inventory)).toEqual(['coat -', 'mail -']);
  });

  it.each([5, 6])('gives an equipped one of %i copies a row of its own and puts it back', (total) => {
    const equipped = equip({ a: of(hook, total) }, 0);

    expect(shown(equipped)).toEqual(['hook +', `hook - ×${total - 1}`]);
    expect(shown(equip(equipped, 0, false))).toEqual([`hook - ×${total}`]);
  });

  it('keeps the note and writes nothing when nothing changes', () => {
    const inventory = { a: of(hook, 2, true, 'bent') };

    expect(Object.values(equip(inventory, 1))).toEqual([of(hook, 1, true, 'bent'), of(hook, 1, true, 'bent')]);
    expect(equipRow(itemsOf(inventory), rowsOf(inventory)[0]!, true)).toEqual({});
  });

  it('takes a free id when the next one is taken', () => {
    const inventory = equip({ 'weapon-hook-1': of(rope), a: of(hook, 2, true) }, 2);

    expect(Object.keys(inventory)).toEqual(['weapon-hook-1', 'a', 'weapon-hook-2']);
  });
});

describe('removing and counting', () => {
  it.each<[string, Inventory, number, string[]]>([
    ['the equipped copy', { a: of(hook, 2, true) }, 0, ['hook -']],
    ['the other copy', { a: of(hook, 2, true) }, 1, ['hook +']],
    ['the shared row', { a: of(hook, 6, true) }, 1, ['hook +']],
    ['one stored item of two', { a: of(rope, 2), b: of(rope) }, 0, ['rope']],
  ])('removes only %s and brings it back', (_, inventory, row, expected) => {
    const { patch, undoPatch } = inventoryPatches(
      contentOf(inventory),
      removeRow(itemsOf(inventory), rowsOf(inventory)[row]!, unlocked),
    );
    const removed = mergePatch({ inventory }, patch);

    expect(shown(removed.inventory!)).toEqual(expected);
    expect(undone(removed, undoPatch)).toEqual({ inventory });
  });

  it.each<[number, string[]]>([
    [7, ['hook +', 'hook - ×7']],
    [3, ['hook +', 'hook -', 'hook -', 'hook -']],
    [1, ['hook +', 'hook -']],
  ])('sets the shared row to %i', (quantity, expected) => {
    expect(shown(count({ a: of(hook, 6, true) }, 1, quantity))).toEqual(expected);
  });

  it('leaves the other copy at its place when the first one is removed', () => {
    const inventory = { a: of(hook, 1, false), r: of(rope), b: of(hook, 1, true) };

    expect(shown(inventory)).toEqual(['hook -', 'hook +', 'rope']);
    expect(shown(remove(inventory, 0))).toEqual(['hook +', 'rope']);
  });

  it('sets the quantity of what cannot be equipped and ignores a single copy', () => {
    expect(shown(count({ a: of(rope, 2) }, 0, 9))).toEqual(['rope ×9']);
    expect(setQuantity(itemsOf({ a: of(hook, 2) }), rowsOf({ a: of(hook, 2) })[0]!, 3, unlocked)).toEqual({});
  });
});

describe('undoing a removal after later changes', () => {
  const add = (inventory: Inventory, entry: string) => apply(inventory, addEntry(itemsOf(inventory), entry));

  function removal(inventory: Inventory, row: number, lock = unlocked) {
    const { patch, undoPatch } = inventoryPatches(
      contentOf(inventory),
      removeRow(itemsOf(inventory), rowsOf(inventory)[row]!, lock),
    );
    return {
      removed: mergePatch({ inventory }, patch).inventory!,
      undo: (current: Inventory) => undone({ inventory: current }, undoPatch).inventory!,
      undoChanges: (current: Inventory) => undoPatch({ inventory: current }).inventory as InventoryChanges,
    };
  }

  it('keeps a copy that was added in between', () => {
    const { removed, undo } = removal({ a: of(hook, 3) }, 0);

    expect(shown(undo(add(removed, hook)))).toEqual(Array(4).fill('hook -'));
  });

  it('keeps the item that took the id of the removed one', () => {
    const { removed, undo } = removal({ a: of(hook, 1, true), 'weapon-hook-1': of(hook, 1, true) }, 1);
    const equipped = equip(add(removed, hook), 1);

    expect(Object.keys(equipped)).toEqual(['a', 'weapon-hook-1']);
    expect(shown(undo(equipped))).toEqual(['hook +', 'hook +', 'hook +']);
  });

  it('brings a shared row back with its quantity and note', () => {
    const { removed, undo } = removal({ a: of(hook, 6, true, 'bent') }, 1);
    const current = undo(equip(removed, 0, false));

    expect(shown(current)).toEqual(['hook - ×6']);
    expect(Object.values(current).map(({ note }) => note)).toEqual(['bent']);
  });

  it('keeps an own item that took the id of the removed one', () => {
    const { removed, undo } = removal({ 'own-1': { name: 'Map', quantity: 2 } }, 0);
    const current = apply(removed, addOwnItem(itemsOf(removed), 'Seal'));

    expect(shown(undo(current))).toEqual(['Seal', 'Map ×2']);
  });

  it.each<[string, (removed: Inventory) => Inventory, string[]]>([
    ['its group is unchanged', (removed) => equip(removed, 1), ['coat -', 'coat -', 'mail +']],
    ['its group is changed too', (removed) => equip(add(removed, coat), 2), ['coat -', 'coat -', 'coat -', 'mail +']],
  ])('leaves the slot to what was equipped in between when %s', (_, change, expected) => {
    const { removed, undo } = removal({ a: of(coat, 2, true), b: of(mail) }, 0);
    const inventory = undo(change(removed));

    expect(shown(inventory)).toEqual(expected);
    expect(Object.values(inventory).filter((item) => 'equipped' in item && item.equipped)).toHaveLength(1);
  });

  it('brings worn armor back as worn when the slot is still free', () => {
    const { removed, undo } = removal({ a: of(coat, 2, true) }, 0);

    expect(shown(undo(add(removed, coat)))).toEqual(['coat -', 'coat -', 'coat +']);
  });

  it('brings the only armor back as worn when a new copy took its id', () => {
    const { removed, undo } = removal({ 'armor-coat-1': of(coat, 1, true) }, 0);
    const current = add(removed, coat);

    expect(current).toEqual({ 'armor-coat-1': of(coat) });
    expect(shown(undo(current))).toEqual(['coat -', 'coat +']);
  });

  it.each<[string, Inventory, number, string[]]>([
    ['no copy is equipped', { a: of(hook, 3, false) }, 0, ['hook -', 'hook -']],
    ['the first copy is equipped', { a: of(hook, 3, true) }, 1, ['hook +', 'hook -']],
  ])('only raises the quantity for a locked character when %s', (_, inventory, row, expected) => {
    const first = removal(inventory, row, locked);
    const second = removal(first.removed, row, locked);

    expect(changesEquipment(first.undoChanges(second.removed))).toBe(false);
    expect(shown(first.undo(second.removed))).toEqual(expected);
  });

  it('raises the quantity of an equal item that cannot be equipped', () => {
    const { removed, undo } = removal({ 'item-rope-1': of(rope, 2) }, 0);

    expect(shown(undo(add(removed, rope)))).toEqual(['rope ×3']);
  });

  it('stores what no longer fits into the quantity as another item', () => {
    const { removed, undo } = removal({ 'item-rope-1': of(rope, 5) }, 0);
    const current = apply(add(removed, rope), { 'item-rope-1': { quantity: 999_998 } });

    expect(shown(undo(current))).toEqual(['rope ×1000000', 'rope ×3']);
  });
});

describe('adding', () => {
  const add = (inventory: Inventory, changes: (items: InventoryRow['shown'][]) => InventoryChanges) =>
    shown(apply(inventory, changes(itemsOf(inventory))));

  it.each<[string, Inventory, string, string[]]>([
    ['a copy that is not equipped', { a: of(hook, 1, true) }, hook, ['hook +', 'hook -']],
    ['one more to the quantity', { a: of(rope) }, rope, ['rope ×2']],
    ['a new item', { a: of(rope) }, hook, ['rope', 'hook -']],
    ['a new item beside one with a note', { a: of(rope, 1, undefined, 'wet') }, rope, ['rope', 'rope']],
  ])('gives %s', (_, inventory, entry, expected) => {
    expect(add(inventory, (items) => addEntry(items, entry))).toEqual(expected);
  });

  it('adds an own item with a free id', () => {
    expect(add({ 'own-1': { name: 'Map', quantity: 1 } }, (items) => addOwnItem(items, ' Seal '))).toEqual([
      'Map',
      'Seal',
    ]);
  });
});

describe('holding an entry', () => {
  const blank = 'demo:gear:sheet';
  const hold = (inventory: Inventory, id: string, entryId: string | null) => {
    const items = itemsOf(inventory);
    return apply(
      inventory,
      holdEntry(
        items,
        items.find((item) => item.id === id)!,
        entryId,
      ),
    );
  };

  it('writes on a single piece itself', () => {
    expect(hold({ a: of(blank) }, 'a', 'test:tune:ebb')).toEqual({ a: { ...of(blank), holds: 'test:tune:ebb' } });
  });

  it('splits one piece off a stack, so the others stay blank', () => {
    expect(hold({ a: of(blank, 3) }, 'a', 'test:tune:ebb')).toEqual({
      a: of(blank, 2),
      'gear-sheet-1': { ...of(blank), holds: 'test:tune:ebb' },
    });
  });

  it('clears one piece of a stack that holds an entry', () => {
    expect(hold({ a: { ...of(blank, 2), holds: 'test:tune:ebb' } }, 'a', null)).toEqual({
      a: { ...of(blank), holds: 'test:tune:ebb' },
      'gear-sheet-1': of(blank),
    });
  });
});

describe('a new item without stats', () => {
  it('takes from its entry that it can be equipped and its slot, but not that it is', () => {
    const inventory = { a: of(coat, 1, true), b: of(coat) };
    const items = shownItems(sheet({ inventory }, statsFor({ a: inventory.a })));

    expect(items.map(({ isEquipped, slot }) => [isEquipped, slot])).toEqual([
      [true, 'armor'],
      [false, 'armor'],
    ]);
  });
});

describe('the starting equipment', () => {
  const stats = statsFor({ a: of(coat, 2, true), r: of(rope, 2) });
  const start = sheet({}, stats);
  const items = shownItems(start);

  it('is stored as a whole with the first change and writes the same patch from the same state', () => {
    const changes = equipRow(items, inventoryRows(items)[1]!, true);
    const { patch } = inventoryPatches(start, changes);
    const once = mergePatch({}, patch);

    expect(Object.keys(once.inventory!)).toEqual(['a', 'r', 'armor-coat-1']);
    expect(once.inventory!.a).toEqual(of(coat, 1, false));
    expect(mergePatch(once, patch)).toEqual(once);
  });

  it('can be undone', () => {
    const { patch, undoPatch } = inventoryPatches(start, removeRow(items, inventoryRows(items)[2]!, unlocked));

    expect(undone(mergePatch({}, patch), undoPatch).inventory).toEqual({ a: of(coat, 2, true), r: of(rope, 2) });
  });
});

describe('undoing the first removal from the starting equipment', () => {
  it('keeps a later change to another item', () => {
    const start = sheet({}, statsFor({ a: of(coat, 2, true), r: of(rope, 2) }));
    const items = shownItems(start);
    const { patch, undoPatch } = inventoryPatches(start, removeRow(items, inventoryRows(items)[0]!, unlocked));
    const current = count(mergePatch({}, patch).inventory!, 1, 9);

    expect(shown(undone({ inventory: current }, undoPatch).inventory!)).toEqual(['coat +', 'coat -', 'rope ×9']);
  });
});

describe('a locked character', () => {
  const inventory = { a: of(hook, 1, true), r: of(rope), b: of(hook, 1, false), c: of(hook, 1, true) };
  const items = itemsOf(inventory);
  const rows = inventoryRows(items);

  it.each<[string, InventoryChanges, boolean]>([
    ['removing a copy that is not equipped', removeRow(items, rows[1]!, locked), false],
    ['removing an equipped copy stored on its own', removeRow(items, rows[0]!, locked), false],
    [
      'removing an equipped copy that shares its item',
      removeRow(itemsOf({ a: of(hook, 2, true) }), rowsOf({ a: of(hook, 2, true) })[0]!, locked),
      true,
    ],
    ['a quantity', setQuantity(items, rows[3]!, 2, locked), false],
    ['an own item', addOwnItem(items, 'Map'), false],
    ['equipping', equipRow(items, rows[1]!, true), true],
    ['a new entry', addEntry(items, mail), true],
  ])('knows whether %s changes the equipment', (_, changes, expected) => {
    expect(changesEquipment(changes)).toBe(expected);
  });
});

describe('any sequence of changes', () => {
  function seeded(seed: number) {
    let state = seed;
    return (below: number) => {
      state = (state * 48_271) % 2_147_483_647;
      return state % below;
    };
  }

  type Copy = { group: string; isEquipped: boolean | null };

  const groupOf = (shown: InventoryRow['shown']) => `${nameOf(shown)}/${shown.item.note ?? ''}`;

  function tally(copies: readonly (Copy & { quantity: number })[]) {
    const counted: Record<string, number> = {};
    for (const { group, isEquipped, quantity } of copies) {
      const key = `${group} ${isEquipped}`;
      counted[key] = (counted[key] ?? 0) + quantity;
      if (counted[key] === 0) {
        delete counted[key];
      }
    }
    return counted;
  }

  const tallyOf = (rows: readonly InventoryRow[]) =>
    tally(rows.map(({ shown, isEquipped, quantity }) => ({ group: groupOf(shown), isEquipped, quantity })));

  const slotOf = ({ shown }: InventoryRow) => shown.slot;

  const stateOf = ({ shown, isEquipped, quantity }: InventoryRow) => ({
    group: groupOf(shown),
    isEquipped,
    quantity,
  });

  const places = (rows: readonly { group: string }[]) =>
    rows.map(({ group }) => group).filter((group, index, all) => group !== all[index - 1]);

  it.each(Array.from({ length: 300 }, (_, index) => index + 1))('keeps every copy, seed %i', (seed) => {
    const next = seeded(seed * 7919);
    const entries = [coat, mail, hook, rope];
    const taken = new Set<string>();
    let inventory: Inventory = Object.fromEntries(
      Array.from({ length: 1 + next(5) }, (_, index) => {
        const entry = entries[next(4)]!;
        const { slot } = equippable[entry] ?? {};
        const equipped = equippable[entry] ? next(2) === 0 && !taken.has(slot ?? '') : undefined;
        if (equipped && slot) {
          taken.add(slot);
        }
        return [`i${index}`, of(entry, 1 + next(3), equipped, next(5) === 0 ? 'bent' : undefined)];
      }),
    );

    for (let step = 0; step < 12; step += 1) {
      const rows = rowsOf(inventory);
      const items = itemsOf(inventory);
      const index = next(Math.max(1, rows.length));
      const row = rows[index];
      const expected = rows.map(stateOf);
      const action = row ? next(4) : 3;
      const lock = { isLocked: action !== 0 && action !== 3 && next(3) === 0 };
      const kept = rows.map(stateOf);
      let isRemoval = false;
      let added: string | null = null;
      let changes: InventoryChanges;
      if (row && action === 0) {
        const isEquipped = row.isEquipped !== true;
        changes = equipRow(items, row, isEquipped);
        if (row.isEquipped !== null) {
          if (row.shown.slot) {
            for (const [at, other] of rows.entries()) {
              if (slotOf(other) === row.shown.slot && other.isEquipped) {
                expected.push({ ...expected[at]!, quantity: -1 }, { ...expected[at]!, isEquipped: false, quantity: 1 });
              }
            }
          }
          if (isEquipped || !row.shown.slot) {
            expected.push({ ...expected[index]!, quantity: -1 }, { ...expected[index]!, isEquipped, quantity: 1 });
          }
        }
      } else if (row && action === 1) {
        changes = removeRow(items, row, lock);
        if (lock.isLocked && changesEquipment(changes)) {
          expect(row.isEquipped).toBe(true);
          changes = {};
        } else {
          isRemoval = true;
          expected.splice(index, 1);
          kept.splice(index, 1);
        }
      } else if (row && action === 2) {
        const quantity = 1 + next(7);
        changes = setQuantity(items, row, quantity, lock);
        expect(lock.isLocked && changesEquipment(changes)).toBe(false);
        if (row.isShared || row.isEquipped === null) {
          expected[index] = { ...expected[index]!, quantity };
        }
      } else {
        const entry = entries[next(4)]!;
        changes = addEntry(items, entry);
        added = `${entry.split(':')[2]}/`;
        expected.push({ group: added, isEquipped: equippable[entry] ? false : null, quantity: 1 });
      }

      inventory = apply(inventory, changes);
      const after = rowsOf(inventory);

      expect(tallyOf(after)).toEqual(tally(expected));
      if (!lock.isLocked) {
        const order = places(after.map(stateOf));
        const isNew = added !== null && !kept.some(({ group }) => group === added);
        expect(order).toEqual(places(isNew ? [...kept, { group: added! }] : kept));
        const groupCopies = rows
          .filter((other) => row && groupOf(other.shown) === groupOf(row.shown))
          .reduce((sum, other) => sum + other.quantity, 0);
        const isSplitUp = isRemoval && row?.isEquipped !== null && groupCopies === 5;
        if (isRemoval && !isSplitUp) {
          expect(after.map(stateOf)).toEqual(kept);
        }
      }
      const worn = after.filter(({ isEquipped, shown }) => isEquipped && shown.slot).map(slotOf);
      expect(worn).toEqual([...new Set(worn)]);
    }
  });
});

describe('items that offer a state', () => {
  const ring = 'demo:gear:ring';
  const lamp = 'demo:gear:lamp';
  const horn = 'demo:gear:horn';
  const cloak = 'demo:armor:cloak';
  const offering: Record<string, { equipped?: boolean; slot?: string }> = {
    [ring]: { equipped: false },
    [lamp]: {},
    [horn]: {},
    [cloak]: { equipped: false, slot: 'armor' },
  };
  const lock = { en: 'Needs the drilled hook.' };
  const declared = {
    id: 'bonded',
    label: { en: 'Bonded' },
    title: { en: 'Bonds' },
    limit: { resource: 'bonds', reason: { en: 'All taken.' } },
    single: { en: 'Not two of one.' },
  };
  const checked = { declared, isLocked: false };

  function statsWith(inventory: Inventory, places: number): DerivedStats {
    return {
      values: {},
      resources: { bonds: { max: places } },
      inventory: Object.fromEntries(
        Object.entries(inventory).map(([id, item]) => {
          const found = 'entry' in item ? offering[item.entry] : undefined;
          if (!('entry' in item) || !found) {
            return [id, statsFor({ [id]: item }).inventory![id]!];
          }
          return [
            id,
            {
              ...item,
              ...(found.equipped !== undefined && { equipped: item.equipped === true }),
              ...(found.slot && { slot: found.slot }),
              states: { bonded: item.states?.bonded === true },
              ...(item.entry === horn && { stateLocks: { bonded: lock } }),
            },
          ];
        }),
      ),
    };
  }

  const content = (inventory: Inventory, places = 2) => sheet({ inventory }, statsWith(inventory, places));
  const items = (inventory: Inventory) => shownItems(content(inventory));
  const rows = (inventory: Inventory) => inventoryRows(items(inventory));
  const bonded = (entry: string, quantity = 1, equipped?: boolean) =>
    ({ ...of(entry, quantity, equipped), states: { bonded: true } }) as InventoryItem;
  const show = (inventory: Inventory) => rows(inventory).map((row) => `${text(row)}${row.states.size > 0 ? ' *' : ''}`);
  const change = (inventory: Inventory, changes: InventoryChanges) =>
    mergePatch({ inventory }, inventoryPatches(content(inventory), changes).patch).inventory!;
  const bond = (inventory: Inventory, row: number, isOn = true) =>
    change(inventory, stateRow(items(inventory), rows(inventory)[row]!, 'bonded', isOn));
  const wear = (inventory: Inventory, row: number, isEquipped = true) =>
    change(inventory, equipRow(items(inventory), rows(inventory)[row]!, isEquipped));
  const drop = (inventory: Inventory, row: number, isLocked = false) =>
    change(inventory, removeRow(items(inventory), rows(inventory)[row]!, { isLocked }));
  const dropped = (inventory: Inventory, row: number, places = 2, states = checked) => {
    const changes = removeRow(items(inventory), rows(inventory)[row]!, unlocked);
    const { patch, undoPatch } = inventoryPatches(content(inventory, places), changes, states);
    return { removed: mergePatch({ inventory }, patch).inventory!, undoPatch };
  };
  const undo = (current: Inventory, undoPatch: PatchOf) => undone({ inventory: current }, undoPatch).inventory!;

  it('lists what offers a state copy by copy, without equipping what cannot be equipped', () => {
    const inventory = { a: of(lamp, 2) };

    expect(show(inventory)).toEqual(['lamp', 'lamp']);
    const changed = bond(inventory, 1);

    expect(show(changed)).toEqual(['lamp', 'lamp *']);
    expect(Object.values(changed)).toEqual([of(lamp), bonded(lamp)].map((item) => expect.objectContaining(item)));
    expect(Object.values(changed).some((item) => 'equipped' in item)).toBe(false);
  });

  it('bonds the second copy while the first one is equipped', () => {
    const changed = bond({ a: of(ring, 2, true) }, 1);

    expect(show(changed)).toEqual(['ring +', 'ring - *']);
    expect(changed).toEqual({ a: of(ring, 1, true), 'gear-ring-1': bonded(ring, 1, false) });
    expect(show(bond(changed, 1, false))).toEqual(['ring +', 'ring -']);
  });

  it('keeps each mark of a copy when the other one changes', () => {
    const both = bond(wear({ a: of(ring, 2) }, 0), 0);

    expect(show(both)).toEqual(['ring + *', 'ring -']);
    expect(show(wear(both, 0, false))).toEqual(['ring - *', 'ring -']);
    expect(show(bond(both, 0, false))).toEqual(['ring +', 'ring -']);
    expect(show(wear(both, 1))).toEqual(['ring + *', 'ring +']);
  });

  it('keeps the state when the slot goes to another item', () => {
    const changed = wear({ a: bonded(cloak, 1, true), b: of(mail) }, 1);

    expect(show(changed)).toEqual(['cloak - *', 'mail +']);
  });

  it.each<[string, Inventory, number, string[]]>([
    ['a copy before the one with the state', { a: of(ring), b: bonded(ring) }, 0, ['ring - *']],
    ['a copy before it in one stored item', { a: of(ring), b: bonded(ring, 2) }, 0, ['ring - *', 'ring -']],
    ['the copy with the state', { a: of(ring), b: bonded(ring) }, 1, ['ring -']],
  ])('removes %s and brings it back', (_, inventory, row, expected) => {
    const { removed, undoPatch } = dropped(inventory, row);

    expect(show(removed)).toEqual(expected);
    expect(show(undo(removed, undoPatch))).toEqual(show(inventory));
  });

  it('shares one row from five copies on and takes one out to switch it on', () => {
    const inventory = { a: of(lamp, 5) };

    expect(show(inventory)).toEqual(['lamp ×5']);
    const changed = bond(inventory, 0);

    expect(show(changed)).toEqual(['lamp *', 'lamp ×4']);
    expect(show(bond(changed, 0, false))).toEqual(['lamp ×5']);
    expect(show(change(changed, setQuantity(items(changed), rows(changed)[1]!, 7, unlocked)))).toEqual([
      'lamp *',
      'lamp ×7',
    ]);
  });

  it.each<[string, Inventory, number, string[]]>([
    ['the place is still free', {}, 1, ['ring - *']],
    ['the place was taken meanwhile', { b: bonded(lamp) }, 1, ['lamp *', 'ring -']],
    ['two places are left', { b: bonded(lamp) }, 2, ['lamp *', 'ring - *']],
    ['another of the same entry has it now', { b: bonded(ring) }, 2, ['ring - *', 'ring -']],
  ])('gives the state back with the undo of a removal if %s', (_, added, places, expected) => {
    const { removed, undoPatch } = dropped({ a: bonded(ring) }, 0, places);

    expect(show(undo({ ...removed, ...added }, undoPatch)).sort()).toEqual([...expected].sort());
  });

  it('gives the state back when nothing changed since, and not when it has no place any more', () => {
    const inventory = { a: bonded(ring), b: bonded(lamp) };
    const enough = dropped(inventory, 0);
    const lowered = dropped(inventory, 0, 1);

    expect(undo(enough.removed, enough.undoPatch)).toEqual(inventory);
    expect(show(undo(lowered.removed, lowered.undoPatch))).toEqual(['lamp *', 'ring -']);
  });

  it('brings a locked item back without the state, which a locked character keeps', () => {
    const open = dropped({ a: bonded(horn) }, 0);
    const frozen = dropped({ a: bonded(horn) }, 0, 2, { declared, isLocked: true });

    expect(show(undo(open.removed, open.undoPatch))).toEqual(['horn']);
    expect(show(undo(frozen.removed, frozen.undoPatch))).toEqual(['horn *']);
  });

  it.each<[string, Inventory, number, boolean]>([
    ['a copy stored on its own', { a: bonded(lamp) }, 0, false],
    ['a copy without it', { a: bonded(lamp), b: of(lamp) }, 1, false],
    ['a copy that shares its item', { a: bonded(lamp, 2) }, 0, true],
  ])('knows whether removing %s changes a state', (_, inventory, row, expected) => {
    expect(changesEquipment(removeRow(items(inventory), rows(inventory)[row]!, locked))).toBe(expected);
  });

  it('keeps the ids of a locked character with their states', () => {
    const changed = drop({ a: of(lamp), b: bonded(lamp) }, 0, true);

    expect(changed).toEqual({ b: bonded(lamp) });
  });

  it('keeps a state that the stats do not offer when a copy is split off', () => {
    const inventory = { a: { ...of(hook, 2), states: { bonded: true } } as InventoryItem };

    expect(Object.values(wear(inventory, 1))).toEqual([
      expect.objectContaining({ states: { bonded: true }, quantity: 1 }),
      { entry: hook, quantity: 1, equipped: true },
    ]);
  });

  it('writes no state for an item without states', () => {
    const inventory = { a: of(hook, 2), r: of(rope, 2) };
    const { patch } = inventoryPatches(content(inventory), equipRow(items(inventory), rows(inventory)[1]!, true));

    expect(patch).toStrictEqual({
      inventory: { a: { quantity: 1 }, 'weapon-hook-1': { entry: hook, quantity: 1, equipped: true } },
    });
  });

  it('stores the starting equipment whole with the first state, without what only the plugin says', () => {
    const starting = sheet({}, statsWith({ a: of(horn), c: of(cloak, 1, true), r: of(rope) }, 2));
    const shownAtStart = shownItems(starting);
    const [first] = inventoryRows(shownAtStart);
    const { patch } = inventoryPatches(starting, stateRow(shownAtStart, first!, 'bonded', true));

    expect(patch).toStrictEqual({
      inventory: {
        a: { entry: horn, quantity: 1, states: { bonded: true } },
        c: { entry: cloak, quantity: 1, equipped: true, states: { bonded: false } },
        r: { entry: rope, quantity: 1 },
      },
    });
  });
});

describe('stateObstacle', () => {
  const declared = {
    id: 'bonded',
    label: { en: 'Bonded' },
    title: { en: 'Bonds' },
    limit: { resource: 'bonds', reason: { en: 'All taken.' } },
    single: { en: 'Not two of one.' },
  };
  const lock = { en: 'Locked.' };

  it.each<[string, boolean, boolean, number, number, string | undefined]>([
    ['nothing', false, false, 1, 0, undefined],
    ['the lock before everything', false, true, 2, 1, 'Locked.'],
    ['another of the entry before the places', false, false, 2, 1, 'Not two of one.'],
    ['the places', false, false, 2, 0, 'All taken.'],
    ['nothing for one that has it within the limit', true, false, 2, 1, undefined],
    ['the places for one over the limit', true, false, 3, 1, 'All taken.'],
    ['a second one of the entry that already has it', true, false, 2, 2, 'Not two of one.'],
  ])('names %s', (_, isOn, isLocked, taken, alike, expected) => {
    const obstacle = stateObstacle({ isOn, ...(isLocked && { lock }) }, { taken, alike }, declared, 2);

    expect(obstacle?.en).toBe(expected);
  });
});
