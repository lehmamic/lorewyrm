import { LocalDateTime } from '@js-joda/core';
import { describe, expect, it } from 'vitest';

import { isDuplicate, isPollValid, resizePoll } from './poll-draft';

const free = [4, 11, 18, 25].map((day) => LocalDateTime.of(2026, 12, day, 19, 0));
const textOf = (rows: ReturnType<typeof resizePoll>) => rows.map(({ date }) => date?.toString() ?? null);

describe('poll draft', () => {
  it('fills the rows from the free dates and leaves the rest empty', () => {
    expect(textOf(resizePoll([], 5, free))).toEqual([
      '2026-12-04T19:00',
      '2026-12-11T19:00',
      '2026-12-18T19:00',
      '2026-12-25T19:00',
      null,
    ]);
  });

  it('keeps edited dates when the count changes', () => {
    const edited = LocalDateTime.of(2026, 12, 6, 14, 0);
    const three = resizePoll([], 3, free).map((row, index) => (index === 0 ? { ...row, date: edited } : row));

    const five = resizePoll(three, 5, free);
    const two = resizePoll(five, 2, free);

    expect(textOf(five)).toEqual([
      '2026-12-06T14:00',
      '2026-12-11T19:00',
      '2026-12-18T19:00',
      '2026-12-04T19:00',
      '2026-12-25T19:00',
    ]);
    expect(textOf(two)).toEqual(['2026-12-06T14:00', '2026-12-11T19:00']);
  });

  it('refuses empty and repeated dates', () => {
    const rows = resizePoll([], 2, free);
    const repeated = [...rows, { id: 9, date: LocalDateTime.of(2026, 12, 4, 19, 0) }];

    expect(isPollValid(rows)).toBe(true);
    expect(isPollValid([...rows, { id: 9, date: null }])).toBe(false);
    expect(isDuplicate(repeated, 2)).toBe(true);
    expect(isDuplicate(repeated, 0)).toBe(false);
    expect(isPollValid(repeated)).toBe(false);
    expect(isPollValid([])).toBe(false);
  });
});
