import { describe, expect, it } from 'vitest';

import { nextTitleNumber } from './next-title-number';

const titleOf = (number: number) => `Session ${number}`;

describe('nextTitleNumber', () => {
  it('counts on from the existing sessions', () => {
    expect(nextTitleNumber([], titleOf)).toBe(1);
    expect(nextTitleNumber(['Session 1', 'The heist'], titleOf)).toBe(3);
  });

  it('skips a number that is taken after a deletion', () => {
    expect(nextTitleNumber(['Session 2', 'Session 3'], titleOf)).toBe(4);
  });
});
