import { LocalDate, LocalDateTime, LocalTime } from '@js-joda/core';

export type WeekStartsOn = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function today(): LocalDate {
  return LocalDate.now();
}

export function formatIsoLocalTime(value: LocalTime): string {
  const base = `${pad(value.hour())}:${pad(value.minute())}:${pad(value.second())}`;
  const nanos = value.nano();

  return nanos === 0 ? base : `${base}.${String(nanos).padStart(9, '0').replace(/0+$/, '')}`;
}

export function formatIsoLocalDateTime(value: LocalDateTime): string {
  return `${value.toLocalDate().toString()}T${formatIsoLocalTime(value.toLocalTime())}`;
}

export function formatTimeInput(value: LocalTime): string {
  return `${pad(value.hour())}:${pad(value.minute())}`;
}

function toTime(hours: number, minutes: number): LocalTime | null {
  return hours < 24 && minutes < 60 ? LocalTime.of(hours, minutes) : null;
}

export function normalizeTimeInput(input: string, { partial = false }: { partial?: boolean } = {}): LocalTime | null {
  const value = input.trim();

  const withColon = value.match(/^(\d{1,2})[:.h](\d{2})$/);

  if (withColon) {
    return toTime(Number(withColon[1]), Number(withColon[2]));
  }

  const digits = value.match(/^\d{1,4}$/) ? value : null;

  if (!digits) {
    return null;
  }

  if (digits.length >= 3) {
    return toTime(Number(digits.slice(0, -2)), Number(digits.slice(-2)));
  }

  return partial ? toTime(Number(digits), 0) : null;
}

export function startOfMonth(value: LocalDate): LocalDate {
  return value.withDayOfMonth(1);
}

export function isSameMonth(a: LocalDate, b: LocalDate): boolean {
  return a.year() === b.year() && a.monthValue() === b.monthValue();
}

export function isWithinRange(value: LocalDate, min?: LocalDate | null, max?: LocalDate | null): boolean {
  return (!min || !value.isBefore(min)) && (!max || !value.isAfter(max));
}

export function clampDate(value: LocalDate, min?: LocalDate | null, max?: LocalDate | null): LocalDate {
  if (min && value.isBefore(min)) {
    return min;
  }

  if (max && value.isAfter(max)) {
    return max;
  }

  return value;
}

export function dayOfWeek(value: LocalDate): WeekStartsOn {
  return (value.dayOfWeek().value() % 7) as WeekStartsOn;
}

export function isWeekend(value: LocalDate): boolean {
  const day = dayOfWeek(value);
  return day === 0 || day === 6;
}

export function startOfWeek(value: LocalDate, weekStartsOn: WeekStartsOn): LocalDate {
  return value.minusDays((dayOfWeek(value) - weekStartsOn + 7) % 7);
}

export function endOfWeek(value: LocalDate, weekStartsOn: WeekStartsOn): LocalDate {
  return startOfWeek(value, weekStartsOn).plusDays(6);
}

export function monthGrid(month: LocalDate, weekStartsOn: WeekStartsOn): LocalDate[][] {
  const first = startOfMonth(month);
  const weeks: LocalDate[][] = [];
  let cursor = startOfWeek(first, weekStartsOn);

  do {
    const week: LocalDate[] = [];

    for (let index = 0; index < 7; index += 1) {
      week.push(cursor);
      cursor = cursor.plusDays(1);
    }

    weeks.push(week);
  } while (isSameMonth(cursor, first));

  return weeks;
}
