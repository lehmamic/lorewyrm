import { describe, expect, it } from 'vitest';

import { nextSessionNumber } from './next-session-title';

const titleOf = (number: number) => `Session ${number}`;

describe('nextSessionNumber', () => {
  it('counts on from the existing sessions', () => {
    expect(nextSessionNumber([], titleOf)).toBe(1);
    expect(nextSessionNumber(['Session 1', 'The heist'], titleOf)).toBe(3);
  });

  it('skips a number that is taken after a deletion', () => {
    expect(nextSessionNumber(['Session 2', 'Session 3'], titleOf)).toBe(4);
  });
});
