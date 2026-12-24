import { describe, expect, it } from 'vitest';

import { withoutReplacedIds } from './replaced-ids.ts';

const ids = new Map([
  ['demo:spell:dart', 'demo:spell:bolt'],
  ['demo:spell:arrow', 'demo:spell:bolt'],
]);

describe('withoutReplacedIds', () => {
  it.each([
    ['demo:spell:dart', 'demo:spell:bolt'],
    ['demo:spell:dart-storm', 'demo:spell:dart-storm'],
    ['demo:spell:dart#target', 'demo:spell:bolt#target'],
    ['the demo:spell:dart id', 'the demo:spell:dart id'],
    [
      '[a](entry:demo:spell:dart) [b](entry:demo:spell:dart-storm)',
      '[a](entry:demo:spell:bolt) [b](entry:demo:spell:dart-storm)',
    ],
    [{ has: 'demo:spell:dart' }, { has: 'demo:spell:bolt' }],
    [{ 'demo:spell:dart': 1, 'demo:spell:bolt': 2 }, { 'demo:spell:bolt': 2 }],
    [
      ['demo:spell:dart', 'x', 'demo:spell:arrow', 'x'],
      ['demo:spell:bolt', 'x', 'x'],
    ],
    [
      [1, null, true],
      [1, null, true],
    ],
  ])('turns %j into %j', (value, expected) => {
    expect(withoutReplacedIds(value, ids)).toEqual(expected);
  });

  it('returns the same value without replaced ids', () => {
    const value = { has: 'demo:spell:dart' };

    expect(withoutReplacedIds(value, new Map())).toBe(value);
  });
});
