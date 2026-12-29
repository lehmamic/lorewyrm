import { describe, expect, it } from 'vitest';

import type { CharacterPlay, ContentsPart, Entry, Inventory, InventoryItem } from '@lorewyrm/plugin-api';

import { packFind } from '../rule-engine/pack-find';
import { inventoryRows, maxQuantity } from './inventory-rows';
import { partsOf, unpackPatches } from './inventory-unpack';
import { mergePatch } from './merge-patch';
import { type SheetContent, shownItems } from './sheet-content';

const rope = 'demo:item:rope';
const wick = 'demo:item:wick';
const kit = 'demo:item:kit';

const part = (entry: string, quantity: number): ContentsPart => ({ entry, quantity });

const entries: Record<string, Entry> = Object.fromEntries(
  [
    { id: rope, replaces: ['demo:item:old-rope'] },
    { id: wick },
    { id: kit, contents: [part(rope, 2), part(wick, 5)] },
  ].map((entry) => [entry.id, { type: 'item', name: { en: entry.id }, ...entry }]),
);
const former: Record<string, string> = { 'demo:item:old-rope': rope };
const find = packFind((id: string) => entries[former[id] ?? id] ?? null, {});
const currentId = (id: string) => find(id)?.id ?? id;

const of = (entry: string, quantity = 1, note?: string) =>
  ({ entry, quantity, ...(note && { note }) }) as InventoryItem;

function contentOf(play: CharacterPlay): SheetContent {
  return {
    character: { systemId: 'demo', level: 1, values: {}, choices: {}, entries: [], play },
    data: { stats: { values: {} }, rolls: [], hasFailed: false },
    find,
  };
}

function unpacked(play: CharacterPlay) {
  const content = contentOf(play);
  const items = shownItems(content);
  const row = inventoryRows(items).find(({ shown }) => shown.entry?.id === kit)!;
  const { patch, undoPatch } = unpackPatches(content, { items, row, currentId });
  return { play: mergePatch(play, patch), undoPatch };
}

const undone = ({ undoPatch }: ReturnType<typeof unpacked>, current: CharacterPlay) =>
  mergePatch(current, undoPatch(current)).inventory;

describe('unpacking', () => {
  it.each<[string, Inventory, Inventory]>([
    [
      'takes the only pack away and adds its parts at the end',
      { k: of(kit) },
      { 'item-rope-1': of(rope, 2), 'item-wick-1': of(wick, 5) },
    ],
    [
      'takes one of three packs and raises a part that is carried',
      { k: of(kit, 3), r: of(rope, 4) },
      { k: of(kit, 2), r: of(rope, 6), 'item-wick-1': of(wick, 5) },
    ],
    [
      'raises a part that is stored under a former id',
      { r: of('demo:item:old-rope'), k: of(kit) },
      { r: of('demo:item:old-rope', 3), 'item-wick-1': of(wick, 5) },
    ],
    [
      'leaves a part with a note alone',
      { r: of(rope, 1, 'frayed'), k: of(kit) },
      { r: of(rope, 1, 'frayed'), 'item-rope-1': of(rope, 2), 'item-wick-1': of(wick, 5) },
    ],
    [
      'puts what goes over the highest quantity into a new item',
      { r: of(rope, maxQuantity - 1), k: of(kit) },
      { r: of(rope, maxQuantity), 'item-rope-1': of(rope, 1), 'item-wick-1': of(wick, 5) },
    ],
  ])('%s, and undo puts everything back', (_, inventory, expected) => {
    const change = unpacked({ inventory });

    expect(change.play.inventory).toEqual(expected);
    expect(undone(change, change.play)).toEqual(inventory);
  });

  it('keeps what changed in between when it is undone', () => {
    const change = unpacked({ inventory: { k: of(kit, 2), r: of(rope) } });
    const inventory: Inventory = {
      ...change.play.inventory,
      r: of(rope, 8),
      'item-wick-1': of(wick, 1),
      own: { name: 'Map', quantity: 1 },
    };

    expect(undone(change, { inventory })).toEqual({
      k: of(kit, 2),
      r: of(rope, 6),
      own: { name: 'Map', quantity: 1 },
    });
  });

  it('takes a part from another stack when the one it went to is gone', () => {
    const change = unpacked({ inventory: { k: of(kit), r: of(rope) } });
    const inventory: Inventory = { 'item-wick-1': of(wick, 5), other: of(rope, 3) };

    expect(undone(change, { inventory })).toEqual({ k: of(kit), other: of(rope, 1) });
  });

  it('takes the copies without a mark first when it is undone', () => {
    const change = unpacked({
      inventory: { r: { ...of(rope), states: { bonded: true } } as InventoryItem, k: of(kit) },
    });
    const bonded = { ...of(rope, 2), states: { bonded: true } } as InventoryItem;
    const inventory: Inventory = { r: bonded, 'item-rope-1': { ...of(rope), equipped: true } as InventoryItem };

    expect(undone(change, { inventory })).toEqual({ r: { ...bonded, quantity: 1 }, k: of(kit) });
  });

  it('puts new parts last in a stored order and gives the pack its place back', () => {
    const play: CharacterPlay = {
      inventory: { r: of(rope), k: of(kit), own: { name: 'Map', quantity: 1 } },
      inventoryOrder: ['k', 'own', 'r'],
    };
    const change = unpacked(play);
    const shown = (current: CharacterPlay) => shownItems(contentOf(current)).map(({ id }) => id);

    expect(shown(change.play)).toEqual(['own', 'r', 'item-wick-1']);
    expect(shown(mergePatch(change.play, change.undoPatch(change.play)))).toEqual(['k', 'own', 'r']);
  });

  it('counts a part once that is named by its current and a former id', () => {
    const entry = { ...entries[kit]!, contents: [part('demo:item:old-rope', 1), part(rope, 2)] };

    expect(partsOf(entry, currentId)).toEqual([part(rope, 3)]);
  });
});
