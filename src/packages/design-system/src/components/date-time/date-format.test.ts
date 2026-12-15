import { LocalDate, LocalDateTime, LocalTime } from '@js-joda/core';
import { describe, expect, it } from 'vitest';

import {
  DateStyle,
  formatHour,
  formatLocalDate,
  formatLocalDateTime,
  formatLocalTime,
  formatMonthYear,
  uses12HourClock,
  weekdayNames,
} from './date-format';

const date = LocalDate.of(2027, 1, 16);

describe('date-format', () => {
  it('formats in English', () => {
    expect(formatLocalDate(date, 'en-US')).toBe('Sat, Jan 16, 2027');
    expect(formatLocalDate(date, 'en', DateStyle.Long)).toBe('Saturday, January 16, 2027');
    expect(formatMonthYear(date, 'en-US')).toBe('January 2027');
    expect(formatLocalTime(LocalTime.of(19, 30), 'en-US')).toBe('07:30 PM');
    expect(formatLocalDateTime(LocalDateTime.of(2027, 1, 16, 14, 0), 'en-US')).toBe('Sat, Jan 16, 2027, 02:00 PM');
    expect(formatHour(0, 'en-US')).toBe('12 AM');
    expect(formatHour(19, 'en-US')).toBe('7 PM');
    expect(uses12HourClock('en-US')).toBe(true);
  });

  it('formats in German', () => {
    expect(formatLocalDate(date, 'de-CH')).toBe('Sa., 16. Jan. 2027');
    expect(formatLocalDate(date, 'de', DateStyle.Long)).toBe('Samstag, 16. Januar 2027');
    expect(formatMonthYear(date, 'de')).toBe('Januar 2027');
    expect(formatLocalTime(LocalTime.of(19, 30), 'de-CH')).toBe('19:30');
    expect(formatLocalDateTime(LocalDateTime.of(2027, 1, 16, 14, 0), 'de')).toBe('Sa., 16. Jan. 2027, 14:00');
    expect(formatHour(7, 'de')).toBe('07');
    expect(uses12HourClock('de-CH')).toBe(false);
  });

  it('falls back to English for other and missing locales', () => {
    expect(formatLocalDate(date, 'fr-FR')).toBe('Sat, Jan 16, 2027');
    expect(formatLocalDate(date)).toBe('Sat, Jan 16, 2027');
  });

  it('names the weekdays from the configured start', () => {
    expect(weekdayNames('en-US', 1)[0]).toBe('Mon');
    expect(weekdayNames('en-US', 0)[0]).toBe('Sun');
    expect(weekdayNames('en-US', 1, DateStyle.Long)[6]).toBe('Sunday');
    expect(weekdayNames('de-CH', 1)).toEqual(['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']);
  });
});
