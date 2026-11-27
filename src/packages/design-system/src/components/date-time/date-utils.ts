export type IsoDate = string;
export type IsoTime = string;
export type IsoDateTime = string;
export type WeekStartsOn = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type DateParts = { year: number; month: number; day: number };
export type TimeParts = { hours: number; minutes: number };

const datePattern = /^(\d{4})-(\d{2})-(\d{2})$/;
const timePattern = /^([01]\d|2[0-3]):([0-5]\d)$/;
const dateTimePattern = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/;

export function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function parseIsoDate(value: string | null | undefined): DateParts | null {
  const match = value?.match(datePattern);

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day, 12);

  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }

  return { year, month, day };
}

export function isValidIsoDate(value: string | null | undefined): value is IsoDate {
  return parseIsoDate(value) !== null;
}

export function toLocalDate(value: IsoDate): Date {
  const parts = parseIsoDate(value);

  if (!parts) {
    throw new Error(`Invalid ISO date: ${value}`);
  }

  return new Date(parts.year, parts.month - 1, parts.day, 12);
}

export function toIsoDate(date: Date): IsoDate {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayIsoDate(): IsoDate {
  return toIsoDate(new Date());
}

export function parseIsoTime(value: string | null | undefined): TimeParts | null {
  const match = value?.match(timePattern);
  return match ? { hours: Number(match[1]), minutes: Number(match[2]) } : null;
}

export function isValidIsoTime(value: string | null | undefined): value is IsoTime {
  return parseIsoTime(value) !== null;
}

export function toIsoTime(hours: number, minutes: number): IsoTime {
  return `${pad(hours)}:${pad(minutes)}`;
}

export function parseIsoDateTime(value: string | null | undefined): { date: IsoDate; time: IsoTime } | null {
  const match = value?.match(dateTimePattern);

  if (!match || !isValidIsoDate(match[1]) || !isValidIsoTime(match[2])) {
    return null;
  }

  return { date: match[1], time: match[2] };
}

export function joinIsoDateTime(date: IsoDate, time: IsoTime): IsoDateTime {
  return `${date}T${time}`;
}

export function normalizeTimeInput(input: string, { partial = false }: { partial?: boolean } = {}): IsoTime | null {
  const value = input.trim();

  const withColon = value.match(/^(\d{1,2})[:.h](\d{2})$/);

  if (withColon) {
    const hours = Number(withColon[1]);
    const minutes = Number(withColon[2]);
    return hours < 24 && minutes < 60 ? toIsoTime(hours, minutes) : null;
  }

  const digits = value.match(/^\d{1,4}$/) ? value : null;

  if (!digits) {
    return null;
  }

  if (digits.length >= 3) {
    const hours = Number(digits.slice(0, -2));
    const minutes = Number(digits.slice(-2));
    return hours < 24 && minutes < 60 ? toIsoTime(hours, minutes) : null;
  }

  if (partial) {
    const hours = Number(digits);
    return hours < 24 ? toIsoTime(hours, 0) : null;
  }

  return null;
}

export function addDays(value: IsoDate, days: number): IsoDate {
  const date = toLocalDate(value);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

export function addMonths(value: IsoDate, months: number): IsoDate {
  const { year, month, day } = parseIsoDate(value)!;
  const target = new Date(year, month - 1 + months, 1, 12);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0, 12).getDate();
  target.setDate(Math.min(day, lastDay));
  return toIsoDate(target);
}

export function addYears(value: IsoDate, years: number): IsoDate {
  return addMonths(value, years * 12);
}

export function startOfMonth(value: IsoDate): IsoDate {
  const { year, month } = parseIsoDate(value)!;
  return `${year}-${pad(month)}-01`;
}

export function isSameMonth(a: IsoDate, b: IsoDate): boolean {
  return a.slice(0, 7) === b.slice(0, 7);
}

export function compareIsoDate(a: IsoDate, b: IsoDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function isWithinRange(value: IsoDate, min?: IsoDate, max?: IsoDate): boolean {
  return (!min || value >= min) && (!max || value <= max);
}

export function clampIsoDate(value: IsoDate, min?: IsoDate, max?: IsoDate): IsoDate {
  if (min && value < min) {
    return min;
  }

  if (max && value > max) {
    return max;
  }

  return value;
}

export function dayOfWeek(value: IsoDate): number {
  return toLocalDate(value).getDay();
}

export function isWeekend(value: IsoDate): boolean {
  const day = dayOfWeek(value);
  return day === 0 || day === 6;
}

export function startOfWeek(value: IsoDate, weekStartsOn: WeekStartsOn): IsoDate {
  const offset = (dayOfWeek(value) - weekStartsOn + 7) % 7;
  return addDays(value, -offset);
}

export function endOfWeek(value: IsoDate, weekStartsOn: WeekStartsOn): IsoDate {
  return addDays(startOfWeek(value, weekStartsOn), 6);
}

export function monthGrid(month: IsoDate, weekStartsOn: WeekStartsOn): IsoDate[][] {
  const first = startOfMonth(month);
  const gridStart = startOfWeek(first, weekStartsOn);
  const weeks: IsoDate[][] = [];
  let cursor = gridStart;

  do {
    const week: IsoDate[] = [];

    for (let index = 0; index < 7; index += 1) {
      week.push(cursor);
      cursor = addDays(cursor, 1);
    }

    weeks.push(week);
  } while (isSameMonth(cursor, first));

  return weeks;
}

export function weekdayNames(
  locale: string | undefined,
  weekStartsOn: WeekStartsOn,
  format: 'short' | 'long' | 'narrow' = 'short',
): string[] {
  const formatter = new Intl.DateTimeFormat(locale, { weekday: format });
  const sunday = new Date(2026, 0, 4, 12);

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(sunday);
    date.setDate(sunday.getDate() + ((weekStartsOn + index) % 7));
    return formatter.format(date).replace(/\.$/, '');
  });
}

export function formatIsoDate(
  value: IsoDate,
  locale?: string,
  options: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' },
): string {
  return new Intl.DateTimeFormat(locale, options).format(toLocalDate(value));
}

export function formatMonthYear(value: IsoDate, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(toLocalDate(value));
}

export function uses12HourClock(locale?: string): boolean {
  const { hourCycle, hour12 } = new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions();
  return hourCycle ? hourCycle === 'h11' || hourCycle === 'h12' : Boolean(hour12);
}

export function formatIsoTime(value: IsoTime, locale?: string): string {
  const parts = parseIsoTime(value);

  if (!parts) {
    return '';
  }

  return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(
    new Date(2000, 0, 1, parts.hours, parts.minutes),
  );
}

export function formatHour(hours: number, locale?: string): string {
  if (!uses12HourClock(locale)) {
    return pad(hours);
  }

  return new Intl.DateTimeFormat(locale, { hour: 'numeric' }).format(new Date(2000, 0, 1, hours, 0));
}

export function formatIsoDateTime(value: IsoDateTime, locale?: string): string {
  const parts = parseIsoDateTime(value);

  if (!parts) {
    return '';
  }

  const { hours, minutes } = parseIsoTime(parts.time)!;
  const date = toLocalDate(parts.date);
  date.setHours(hours, minutes, 0, 0);

  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
