import { LocalDate, LocalDateTime, LocalTime } from '@js-joda/core';
import { describe, expect, it } from 'vitest';

import {
  clampDate,
  endOfWeek,
  formatIsoLocalDateTime,
  formatIsoLocalTime,
  formatTimeInput,
  isWeekend,
  isWithinRange,
  monthGrid,
  normalizeTimeInput,
  startOfWeek,
} from './date-utils';

const date = (value: string) => LocalDate.parse(value);

describe('date-utils', () => {
  it('normalizes typed times', () => {
    expect(normalizeTimeInput('1930')).toEqual(LocalTime.of(19, 30));
    expect(normalizeTimeInput('930')).toEqual(LocalTime.of(9, 30));
    expect(normalizeTimeInput('9:30')).toEqual(LocalTime.of(9, 30));
    expect(normalizeTimeInput('19.30')).toEqual(LocalTime.of(19, 30));
    expect(normalizeTimeInput('19')).toBeNull();
    expect(normalizeTimeInput('19', { partial: true })).toEqual(LocalTime.of(19, 0));
    expect(normalizeTimeInput('2560')).toBeNull();
    expect(normalizeTimeInput('24', { partial: true })).toBeNull();
    expect(normalizeTimeInput('abc')).toBeNull();
  });

  it('writes times for the text field and the wire', () => {
    expect(formatTimeInput(LocalTime.of(9, 5))).toBe('09:05');
    expect(formatIsoLocalTime(LocalTime.of(19, 0))).toBe('19:00:00');
    expect(formatIsoLocalTime(LocalTime.of(19, 0, 0, 500_000_000))).toBe('19:00:00.5');
    expect(formatIsoLocalTime(LocalTime.of(19, 0, 1, 1))).toBe('19:00:01.000000001');
    expect(formatIsoLocalDateTime(LocalDateTime.of(2027, 1, 16, 19, 0))).toBe('2027-01-16T19:00:00');
  });

  it('clamps to a range', () => {
    expect(clampDate(date('2027-01-01'), date('2027-01-10'), date('2027-01-20'))).toEqual(date('2027-01-10'));
    expect(clampDate(date('2027-01-25'), date('2027-01-10'), date('2027-01-20'))).toEqual(date('2027-01-20'));
    expect(clampDate(date('2027-01-15'), date('2027-01-10'), date('2027-01-20'))).toEqual(date('2027-01-15'));
    expect(isWithinRange(date('2027-01-10'), date('2027-01-10'), date('2027-01-20'))).toBe(true);
    expect(isWithinRange(date('2027-01-21'), null, date('2027-01-20'))).toBe(false);
  });

  it('builds a month grid starting on the configured weekday', () => {
    const mondayGrid = monthGrid(date('2027-02-01'), 1);
    expect(mondayGrid[0][0]).toEqual(date('2027-02-01'));
    expect(mondayGrid).toHaveLength(4);

    const sundayGrid = monthGrid(date('2027-01-01'), 0);
    expect(sundayGrid[0][0]).toEqual(date('2026-12-27'));
    expect(sundayGrid.at(-1)?.at(-1)).toEqual(date('2027-02-06'));

    expect(monthGrid(date('2027-05-15'), 1)).toHaveLength(6);
  });

  it('knows weeks and weekends', () => {
    expect(startOfWeek(date('2027-01-16'), 1)).toEqual(date('2027-01-11'));
    expect(endOfWeek(date('2027-01-16'), 1)).toEqual(date('2027-01-17'));
    expect(startOfWeek(date('2027-01-17'), 0)).toEqual(date('2027-01-17'));
    expect(isWeekend(date('2027-01-16'))).toBe(true);
    expect(isWeekend(date('2027-01-18'))).toBe(false);
  });
});
