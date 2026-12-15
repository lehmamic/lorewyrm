import { describe, expect, it } from 'vitest';

import {
  addDays,
  addMonths,
  addYears,
  clampIsoDate,
  endOfWeek,
  formatIsoDate,
  formatIsoDateTime,
  formatIsoTime,
  formatMonthYear,
  isValidIsoDate,
  isWeekend,
  joinIsoDateTime,
  monthGrid,
  normalizeTimeInput,
  parseIsoDate,
  parseIsoDateTime,
  parseIsoTime,
  startOfWeek,
  uses12HourClock,
  weekdayNames,
} from './date-utils';

describe('date-utils', () => {
  it('parses and validates ISO dates', () => {
    expect(parseIsoDate('2027-01-16')).toEqual({ year: 2027, month: 1, day: 16 });
    expect(isValidIsoDate('2027-02-30')).toBe(false);
    expect(isValidIsoDate('16.01.2027')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('parses times and date-times', () => {
    expect(parseIsoTime('19:30')).toEqual({ hours: 19, minutes: 30 });
    expect(parseIsoTime('24:00')).toBeNull();
    expect(parseIsoDateTime('2027-01-16T14:00')).toEqual({ date: '2027-01-16', time: '14:00' });
    expect(parseIsoDateTime('2027-01-16')).toBeNull();
    expect(joinIsoDateTime('2027-01-16', '14:00')).toBe('2027-01-16T14:00');
  });

  it('normalizes typed times', () => {
    expect(normalizeTimeInput('1930')).toBe('19:30');
    expect(normalizeTimeInput('930')).toBe('09:30');
    expect(normalizeTimeInput('9:30')).toBe('09:30');
    expect(normalizeTimeInput('19.30')).toBe('19:30');
    expect(normalizeTimeInput('19')).toBeNull();
    expect(normalizeTimeInput('19', { partial: true })).toBe('19:00');
    expect(normalizeTimeInput('2560')).toBeNull();
    expect(normalizeTimeInput('abc')).toBeNull();
  });

  it('adds days, months and years across boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-29', -1)).toBe('2026-03-28');
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2027-01-15', -1)).toBe('2026-12-15');
    expect(addYears('2028-02-29', 1)).toBe('2029-02-28');
  });

  it('clamps to a range', () => {
    expect(clampIsoDate('2027-01-01', '2027-01-10', '2027-01-20')).toBe('2027-01-10');
    expect(clampIsoDate('2027-01-25', '2027-01-10', '2027-01-20')).toBe('2027-01-20');
    expect(clampIsoDate('2027-01-15', '2027-01-10', '2027-01-20')).toBe('2027-01-15');
  });

  it('builds a month grid starting on the configured weekday', () => {
    const mondayGrid = monthGrid('2027-02-01', 1);
    expect(mondayGrid[0][0]).toBe('2027-02-01');
    expect(mondayGrid).toHaveLength(4);

    const sundayGrid = monthGrid('2027-01-01', 0);
    expect(sundayGrid[0][0]).toBe('2026-12-27');
    expect(sundayGrid.at(-1)?.at(-1)).toBe('2027-02-06');
  });

  it('knows weeks and weekends', () => {
    expect(startOfWeek('2027-01-16', 1)).toBe('2027-01-11');
    expect(endOfWeek('2027-01-16', 1)).toBe('2027-01-17');
    expect(isWeekend('2027-01-16')).toBe(true);
    expect(isWeekend('2027-01-18')).toBe(false);
  });

  it('formats with Intl in the given locale', () => {
    expect(weekdayNames('en-US', 1, 'short')[0]).toBe('Mon');
    expect(weekdayNames('en-US', 0, 'short')[0]).toBe('Sun');
    expect(formatMonthYear('2027-01-16', 'en-US')).toBe('January 2027');
    expect(formatIsoDate('2027-01-16', 'en-US')).toBe('Sat, Jan 16, 2027');
    expect(formatIsoTime('19:30', 'de-CH')).toBe('19:30');
    expect(formatIsoTime('19:30', 'en-US')).toBe('07:30 PM');
    expect(formatIsoDateTime('2027-01-16T14:00', 'de-CH')).toContain('14:00');
    expect(uses12HourClock('en-US')).toBe(true);
    expect(uses12HourClock('de-CH')).toBe(false);
  });
});
