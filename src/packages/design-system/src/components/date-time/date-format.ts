import '@js-joda/locale_de-de';
import '@js-joda/locale_en-us';

import { DateTimeFormatter, LocalDate, type LocalDateTime, LocalTime } from '@js-joda/core';
import { Locale } from '@js-joda/locale';

import { pad, type WeekStartsOn } from './date-utils';

export const DateStyle = {
  Short: 'short' as DateStyle,
  Long: 'long' as DateStyle,
};
export type DateStyle = 'short' | 'long';

type Patterns = {
  date: Record<DateStyle, string>;
  monthYear: string;
  time: string;
  hour: string;
  weekday: Record<DateStyle, string>;
};

const englishPatterns: Patterns = {
  date: { short: 'EEE, MMM d, yyyy', long: 'EEEE, MMMM d, yyyy' },
  monthYear: 'MMMM yyyy',
  time: 'hh:mm a',
  hour: 'h a',
  weekday: { short: 'EEE', long: 'EEEE' },
};

const germanPatterns: Patterns = {
  date: { short: 'EEE, d. MMM yyyy', long: 'EEEE, d. MMMM yyyy' },
  monthYear: 'MMMM yyyy',
  time: 'HH:mm',
  hour: 'HH',
  weekday: { short: 'EEE', long: 'EEEE' },
};

const formatters = new Map<string, DateTimeFormatter>();

function isGerman(locale: string | undefined): boolean {
  return (locale ?? '').toLowerCase().startsWith('de');
}

function patternsFor(locale: string | undefined): Patterns {
  return isGerman(locale) ? germanPatterns : englishPatterns;
}

function formatter(locale: string | undefined, pattern: string): DateTimeFormatter {
  const jodaLocale = isGerman(locale) ? Locale.GERMANY : Locale.US;
  const key = `${jodaLocale.toString()}|${pattern}`;
  let cached = formatters.get(key);

  if (!cached) {
    cached = DateTimeFormatter.ofPattern(pattern).withLocale(jodaLocale);
    formatters.set(key, cached);
  }

  return cached;
}

export function uses12HourClock(locale?: string): boolean {
  return !isGerman(locale);
}

export function formatLocalDate(value: LocalDate, locale?: string, style: DateStyle = DateStyle.Short): string {
  return value.format(formatter(locale, patternsFor(locale).date[style]));
}

export function formatMonthYear(value: LocalDate, locale?: string): string {
  return value.format(formatter(locale, patternsFor(locale).monthYear));
}

export function formatLocalTime(value: LocalTime, locale?: string): string {
  return value.format(formatter(locale, patternsFor(locale).time));
}

export function formatLocalDateTime(value: LocalDateTime, locale?: string): string {
  return `${formatLocalDate(value.toLocalDate(), locale)}, ${formatLocalTime(value.toLocalTime(), locale)}`;
}

export function formatHour(hour: number, locale?: string): string {
  return uses12HourClock(locale)
    ? LocalTime.of(hour, 0).format(formatter(locale, patternsFor(locale).hour))
    : pad(hour);
}

const firstSunday = LocalDate.of(2026, 1, 4);

export function weekdayNames(
  locale: string | undefined,
  weekStartsOn: WeekStartsOn,
  style: DateStyle = DateStyle.Short,
): string[] {
  const weekdayFormatter = formatter(locale, patternsFor(locale).weekday[style]);

  return Array.from({ length: 7 }, (_, index) =>
    firstSunday
      .plusDays((weekStartsOn + index) % 7)
      .format(weekdayFormatter)
      .replace(/\.$/, ''),
  );
}
