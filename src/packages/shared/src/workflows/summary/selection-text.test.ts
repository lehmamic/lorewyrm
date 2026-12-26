import { describe, expect, it } from 'vitest';

import type { CharacterDraft, Choice, ChoiceSelection, Entry, PluginPack } from '@lorewyrm/plugin-api';

import { partsText } from '../../links/text-part';
import { selectionParts } from './selection-text';

const entries: Record<string, Entry> = {
  'test:item:rope': { id: 'test:item:rope', type: 'item', name: { en: 'Rope' } },
  'test:item:torch': { id: 'test:item:torch', type: 'item', name: { en: 'Torch' } },
};
const pack = {
  entries: [],
  values: { might: { label: { en: 'Might' } }, wits: { label: { en: 'Wits' } } },
} as unknown as PluginPack;

function textOf(choice: Choice, selection?: ChoiceSelection, values: CharacterDraft['values'] = {}) {
  return partsText(partsOf(choice, selection, values));
}

function partsOf(choice: Choice, selection?: ChoiceSelection, values: CharacterDraft['values'] = {}) {
  const choices: CharacterDraft['choices'] = selection ? { key: selection } : {};
  return selectionParts(choice, 'key', {
    character: { systemId: 'test', values, choices, entries: [] },
    pack,
    find: (id) => entries[id] ?? null,
    localize: (text) => text.en,
    measures: { system: 'metric', text: (text) => text, labelled: (labelled) => labelled },
  });
}

const gear: Choice = {
  id: 'gear',
  type: 'pick',
  count: 1,
  options: [
    {
      id: 'a',
      label: { en: 'Package A' },
      grants: [
        { type: 'entry', entry: 'test:item:torch', quantity: 2 },
        { type: 'currency', currency: 'gp', amount: 8 },
      ],
    },
    { id: 'rope', label: { en: 'Rope' }, grants: [{ type: 'entry', entry: 'test:item:rope' }] },
    { id: 'plain' },
  ],
};
const items: Choice = { id: 'items', type: 'pick', count: 2, from: { types: ['item'] } };
const bonus: Choice = { id: 'bonus', type: 'assign', targets: ['might', 'wits'], patterns: [[2, 1]] };
const roll: Choice = { id: 'roll', type: 'roll', dice: '3d6', targets: ['might', 'wits'], arrange: 'free' };
const table: Choice = {
  id: 'omen',
  type: 'table',
  dice: ['1d2'],
  rows: [
    { when: [1], result: { id: 'storm', label: { en: 'Storm' } } },
    { when: [2], result: { id: 'calm' } },
  ],
};
const budget: Choice = {
  id: 'points',
  type: 'budget',
  budget: 5,
  items: [
    { target: 'might', min: 8, costs: [0, 1, 2] },
    { target: 'wits', min: 8, costs: [0, 1, 2] },
  ],
};

describe('selectionText', () => {
  it('names picked options with what they contain', () => {
    expect(textOf(gear, { options: ['a'] })).toBe('Package A: Torch ×2, 8 GP');
    expect(textOf(gear, { options: ['rope'] })).toBe('Rope');
    expect(textOf(gear, { options: ['plain', 'gone'] })).toBe('plain, gone');
  });

  it('keeps the id of every entry, also inside a package', () => {
    expect(partsOf(gear, { options: ['a', 'rope'] })).toEqual([
      { kind: 'text', text: 'Package A: ' },
      { kind: 'entry', entryId: 'test:item:torch', text: 'Torch' },
      { kind: 'text', text: ' ×2' },
      { kind: 'text', text: ', ' },
      { kind: 'text', text: '8 GP' },
      { kind: 'text', text: ', ' },
      { kind: 'entry', entryId: 'test:item:rope', text: 'Rope' },
    ]);
  });

  it('names picked entries and falls back to the id', () => {
    expect(textOf(items, { entries: ['test:item:rope', 'test:item:gone'] })).toBe('Rope, test:item:gone');
  });

  it('shows assigned bonuses with a sign and assigned scores without', () => {
    expect(textOf(bonus, { assign: { might: 2, wits: 1 } })).toBe('Might +2, Wits +1');
    expect(textOf({ ...bonus, mode: 'set' } as Choice, { assign: { might: 8 } })).toBe('Might 8');
  });

  it('shows where the rolls went, or the rolls while they are not assigned', () => {
    expect(textOf(roll, { rolls: [12, 9], assign: { might: 12, wits: 9 } })).toBe('Might 12, Wits 9');
    expect(textOf(roll, { rolls: [12, 9], assign: {} })).toBe('12, 9');
  });

  it('names the result of a table', () => {
    expect(textOf(table, { rolls: [1], options: ['storm'] })).toBe('Storm');
    expect(textOf(table, { options: ['calm'] })).toBe('calm');
  });

  it('shows the values a budget reached, not the points', () => {
    expect(textOf(budget, { spend: { might: 2 } }, { might: 10 })).toBe('Might 10, Wits 8');
  });

  it.each([gear, items, bonus, roll, table, budget])('is empty without a selection ($type)', (choice) => {
    expect(textOf(choice)).toBe('');
    expect(textOf(choice, {})).toBe('');
  });
});
