import { describe, expect, it } from 'vitest';

import { balancedColumns } from './balanced-columns';

const upTo = (highest: number) => Array.from({ length: highest }, (_, index) => index + 1);

describe('balancedColumns', () => {
  it.each(upTo(12))('never leaves one of %i cards alone beside free space', (count) => {
    for (const fitting of upTo(6)) {
      const { columns, isLastWide } = balancedColumns(count, fitting);

      expect(columns).toBeGreaterThan(0);
      expect(columns).toBeLessThanOrEqual(fitting);
      expect(columns === 1 || count % columns !== 1 || isLastWide).toBe(true);
    }
  });

  it.each([
    [5, 5, 5, false],
    [5, 3, 3, false],
    [5, 4, 3, false],
    [4, 3, 2, false],
    [7, 3, 3, true],
    [3, 2, 2, true],
    [1, 4, 1, false],
  ])('puts %i cards where %i fit into %i columns', (count, fitting, columns, isLastWide) => {
    expect(balancedColumns(count, fitting)).toEqual({ columns, isLastWide });
  });
});
