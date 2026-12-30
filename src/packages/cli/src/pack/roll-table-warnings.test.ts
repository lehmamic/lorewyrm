import { describe, expect, it } from 'vitest';

import type { Entry } from '@lorewyrm/plugin-api';

import { requireValidRollTables, rollTableWarnings } from './roll-table-warnings.ts';

function table(id: string, ...results: object[]): Entry {
  return { id, type: 'table', name: { en: id }, rollTable: { dice: '1d1', rows: [{ when: 1, results }] } } as Entry;
}

describe('rollTableWarnings', () => {
  it('names at most five unknown ids', () => {
    const entries = [table('x:table:a', ...[...'fedcba'].map((letter) => ({ entry: `x:gear:${letter}` })))];

    expect(rollTableWarnings(entries, [], 'this pack')).toEqual([
      'Warning: 6 entries named by tables are not in this pack (x:gear:a, x:gear:b, x:gear:c, x:gear:d, x:gear:e, …). The app shows only the id until a pack that has it is installed.',
    ]);
  });

  it('is silent when the plugin has the entry', () => {
    const rope = { id: 'x:gear:rope', type: 'gear', name: { en: 'Rope' } } as Entry;

    expect(rollTableWarnings([table('x:table:a', { entry: 'x:gear:rope' })], [rope], 'this pack')).toEqual([]);
  });
});

describe('requireValidRollTables', () => {
  it('fails for a circle across the pack and the plugin', () => {
    expect(() =>
      requireValidRollTables(
        '.',
        [table('x:table:a', { table: 'x:table:b' })],
        [table('x:table:b', { table: 'x:table:a' })],
      ),
    ).toThrow('tables form a circle: x:table:b -> x:table:a -> x:table:b');
  });
});
