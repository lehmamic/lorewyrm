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
  ])('accept %s', (_, view) => {
    expect(schemaErrors('PluginPack', packWith(view))).toEqual([]);
  });

  it.each([
    ['a fact without a label', { facts: [{ id: 'range', path: 'range' }] }],
    ['a fact without a path', { facts: [{ id: 'range', label }] }],
    ['a broken path', { facts: [{ ...fact, path: 'range..normal' }] }],
    ['a score without its path', { scores: [{ id: 'str', label }] }],
    ['an unknown part', { colors: [] }],
  ])('reject %s', (_, view) => {
    expect(schemaErrors('PluginPack', packWith(view))).not.toEqual([]);
  });
});
