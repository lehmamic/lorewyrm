import { describe, expect, it } from 'vitest';

import type { CharacterPlay, Inventory } from '@lorewyrm/plugin-api';

import { addEntry, addOwnItem, type InventoryChanges } from './inventory-rows';
import { addingPatches } from './inventory-taking-off';
import { mergePatch } from './merge-patch';
import { shownItems } from './sheet-content';

const rope = 'demo:item:rope';

function adding(
  play: CharacterPlay,
  changesOf: (items: ReturnType<typeof shownItems>) => InventoryChanges,
  starting: Inventory = {},
) {
  const content = { character: { play }, data: { stats: { values: {}, inventory: play.inventory ?? starting } } };
  const { patch, undoPatch } = addingPatches(content, changesOf(shownItems({ ...content, find: () => null })));
  const undo = (current: CharacterPlay) => mergePatch(current, undoPatch(current)).inventory;
  return { added: mergePatch(play, patch), undo };
}

describe('addingPatches', () => {
  it('raises an entry by a quantity and takes only that many out again', () => {
    const { added, undo } = adding({ inventory: { a: { entry: rope, quantity: 2 } } }, (items) =>
      addEntry(items, rope, 3),
    );

    expect(added.inventory).toEqual({ a: { entry: rope, quantity: 5 } });
    expect(undo(added)).toEqual({ a: { entry: rope, quantity: 2 } });
    expect(undo({ inventory: { a: { entry: rope, quantity: 9 } } })).toEqual({ a: { entry: rope, quantity: 6 } });
  });

  it('adds an own item with a quantity and removes it again', () => {
    const { added, undo } = adding({ inventory: {} }, (items) => addOwnItem(items, 'Letter', 2));

    expect(added.inventory).toEqual({ 'own-1': { name: 'Letter', quantity: 2 } });
    expect(undo(added)).toEqual({});
    expect(undo({ inventory: { 'own-1': { name: 'Seal', quantity: 1 } } })).toEqual({
      'own-1': { name: 'Seal', quantity: 1 },
    });
  });

  it('stores the starting equipment with the first item and keeps it when that is undone', () => {
    const starting: Inventory = { a: { entry: rope, quantity: 1 } };
    const { added, undo } = adding({}, (items) => addOwnItem(items, 'Letter'), starting);

    expect(added.inventory).toEqual({ ...starting, 'own-1': { name: 'Letter', quantity: 1 } });
    expect(undo(added)).toEqual(starting);
  });
});
