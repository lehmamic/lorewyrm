import { describe, expect, it } from 'vitest';

import { bindValue } from './bind-value';

const source = {
  character: {
    systemId: 'demo',
    values: { str: 8, body: 3, gold: 10 },
    choices: {},
    entries: [],
    data: { notes: { origin: 'North' } },
    play: { values: { gold: 4 } },
  },
  stats: { values: { str: 12 }, resources: { hitPoints: { max: 11 } }, tags: ['encumbered'] },
};

describe('bindValue', () => {
  it.each([
    ['values.str', { kind: 'value', value: 12 }],
    ['values.body', { kind: 'value', value: 3 }],
    ['values.gold', { kind: 'value', value: 4 }],
    ['resources.hitPoints', { kind: 'value', value: 11 }],
    ['data.notes.origin', { kind: 'value', value: 'North' }],
    ['entries:armor', { kind: 'entries', type: 'armor' }],
    ['tags', { kind: 'tags', tags: ['encumbered'] }],
    ['rolls', { kind: 'rolls' }],
  ])('reads %s', (path, expected) => {
    expect(bindValue(path, source)).toEqual(expected);
  });

  it.each(['values.missing', 'resources.missing', 'data.notes', 'data.notes.constructor', 'unknown.path'])(
    'finds nothing for %s',
    (path) => {
      expect(bindValue(path, source)).toBeNull();
    },
  );
});
