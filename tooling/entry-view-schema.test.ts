import { describe, expect, it } from 'vitest';

import { schemaErrors } from '../src/packages/cli/src/schema-errors.ts';

const label = { en: 'Range' };
const fact = { id: 'range', label, path: 'range.normal' };

function packWith(view: unknown) {
  return { entries: [], entryViews: { gadget: view } };
}

describe('the entry views of a pack', () => {
  it.each([
    ['an empty view', {}],
    ['a fact with an unknown format', { facts: [{ ...fact, format: 'roman' }] }],
    [
      'all parts',
      {
        subtitle: { path: 'kind', format: 'text' },
        facts: [{ ...fact, format: 'flags', flags: [{ key: 'loud', label }], detail: 'note', listOnly: true }],
        badges: [{ id: 'rare', label, path: 'rare', listOnly: true }],
        scores: [{ id: 'str', label, score: 'str.score', modifier: 'str.mod', save: 'str.save' }],
      },
    ],
    [
      'groups and a price of API 1.30',
      {
        facts: [{ ...fact, format: 'price', currencies: [{ key: 'crown', label }] }],
        groups: [
          { id: 'light', label, tags: ['light'] },
          { id: 'martial', label, anyTags: ['martial'] },
        ],
      },
    ],
  ])('accept %s', (_, view) => {
    expect(schemaErrors('PluginPack', packWith(view))).toEqual([]);
  });

  it.each([
    ['a fact without a label', { facts: [{ id: 'range', path: 'range' }] }],
    ['a fact without a path', { facts: [{ id: 'range', label }] }],
    ['a broken path', { facts: [{ ...fact, path: 'range..normal' }] }],
    ['a score without its path', { scores: [{ id: 'str', label }] }],
    ['an unknown part', { colors: [] }],
    ['a group without tags and anyTags', { groups: [{ id: 'light', label }] }],
    ['a group with an empty list of tags', { groups: [{ id: 'light', label, tags: [] }] }],
    ['a group without a label', { groups: [{ id: 'light', tags: ['light'] }] }],
    ['a price with an empty list of currencies', { facts: [{ ...fact, format: 'price', currencies: [] }] }],
  ])('reject %s', (_, view) => {
    expect(schemaErrors('PluginPack', packWith(view))).not.toEqual([]);
  });
});
