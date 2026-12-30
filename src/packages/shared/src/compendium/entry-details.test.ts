import { describe, expect, it } from 'vitest';

import type { Entry, EntryViews, LocalizedText } from '@lorewyrm/plugin-api';

import { readEntryDetails } from './entry-details';

const localize = (text: LocalizedText) => text.en ?? '';

const views: EntryViews = {
  armor: {
    subtitle: { path: 'category' },
    groups: [{ id: 'light', label: { en: 'Light armor' }, tags: ['light'] }],
    facts: [
      { id: 'weight', label: { en: 'Weight (lb.)' }, path: 'weight' },
      {
        id: 'price',
        label: { en: 'Price' },
        path: 'price',
        format: 'price',
        currencies: [{ key: 'gp', label: { en: 'GP' } }],
      },
      { id: 'armor', label: { en: 'Armor' }, path: 'armor', listOnly: true },
      {
        id: 'traits',
        label: { en: 'Traits' },
        path: 'traits',
        format: 'flags',
        flags: [{ key: 'wet', label: { en: 'Wet' } }],
      },
    ],
    badges: [{ id: 'loud', label: { en: 'Loud' }, path: 'loud' }],
  },
};

const entry = (tags: string[], data: object) =>
  ({ id: 'demo:armor:coat', type: 'armor', name: { en: 'Coat' }, tags, data }) as Entry;

const read = (tags: string[], data: object) => readEntryDetails(entry(tags, data), views, localize);

describe('readEntryDetails', () => {
  it('reads kind, weight, price and the other facts and badges as hints', () => {
    const data = { category: 'Padded', weight: 8, price: { amount: 75, currency: 'gp' }, armor: 11, loud: true };

    expect(read(['light'], data)).toEqual({
      kind: 'Light armor',
      weight: { label: 'Weight (lb.)', amount: 8 },
      price: '75 GP',
      hints: [
        { id: 'armor', label: 'Armor', value: '11' },
        { id: 'loud', label: null, value: 'Loud' },
      ],
    });
  });

  it('keeps that a hint is a list of terms', () => {
    expect(read([], { armor: 11, traits: { wet: true } }).hints).toEqual([
      { id: 'armor', label: 'Armor', value: '11' },
      { id: 'traits', label: 'Traits', value: 'Wet', isTermList: true },
    ]);
  });

  it('takes the subtitle without a matching group and no price of an unknown currency', () => {
    expect(read([], { category: 'Padded', price: { amount: 2, currency: 'shell' } })).toMatchObject({
      kind: 'Padded',
      weight: null,
      price: null,
    });
  });

  it.each([
    ['an entry without data', { id: 'demo:armor:coat', type: 'armor', name: { en: 'Coat' }, tags: ['light'] }],
    ['a type without a view', { ...entry([], { weight: 1 }), type: 'tool' }],
    ['an own item', null],
  ])('gives nothing for %s', (_, found) => {
    expect(readEntryDetails(found as Entry | null, views, localize)).toEqual({
      kind: null,
      weight: null,
      price: null,
      hints: [],
    });
  });
});
