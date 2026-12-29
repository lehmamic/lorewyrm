import { describe, expect, it } from 'vitest';

import type { CharacterPlay, DerivedStats, Inventory } from '@lorewyrm/plugin-api';

import cases from '../../../plugin-api/fixtures/inventory-cases.json';
import { groupKeyOf } from './inventory-order';
import {
  addEntry,
  addOwnItem,
  equipRow,
  type InventoryChanges,
  inventoryPatches,
  inventoryRows,
  stateRow,
} from './inventory-rows';
import { mergePatch } from './merge-patch';
import { type ShownItem, shownItems } from './sheet-content';

type Action = {
  type: string;
  id?: string;
  entryId?: string;
  name?: string;
  quantity?: number;
  isEquipped?: boolean;
  state?: string;
  isOn?: boolean;
};

// The server changes a stored item by its id, which is the row of its first copy here.
function rowOfId(items: readonly ShownItem[], id: string) {
  const shown = items.find((item) => item.id === id)!;
  const group = groupKeyOf(shown.item);
  const alike = items.filter(({ item }) => groupKeyOf(item) === group);
  const copy = alike.slice(0, alike.indexOf(shown)).reduce((sum, { quantity }) => sum + quantity, 0);
  return inventoryRows(items).find((row) => row.group === group && row.copy === copy)!;
}

function changesOf(items: readonly ShownItem[], action: Action): InventoryChanges {
  switch (action.type) {
    case 'add':
      return addEntry(items, action.entryId!, action.quantity);
    case 'addOwn':
      return addOwnItem(items, action.name!, action.quantity);
    case 'equip':
      return equipRow(items, rowOfId(items, action.id!), action.isEquipped!);
    case 'state':
      return stateRow(items, rowOfId(items, action.id!), action.state!, action.isOn!);
    default:
      throw new Error(`Unknown action ${action.type}`);
  }
}

describe('the shared inventory cases', () => {
  it.each(cases)('$name', ({ inventory, derived, actions, expected }) => {
    let play: CharacterPlay = inventory ? { inventory: inventory as unknown as Inventory } : {};
    const data = { stats: { values: {}, inventory: derived } as unknown as DerivedStats };

    for (const action of actions as Action[]) {
      const content = { character: { play }, data, find: () => null };
      play = mergePatch(play, inventoryPatches(content, changesOf(shownItems(content), action)).patch);
    }

    expect(play.inventory).toEqual(expected);
  });
});
