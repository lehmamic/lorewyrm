import '@js-joda/timezone';

import {
  Duration,
  Instant,
  LocalDate,
  LocalDateTime,
  LocalTime,
  OffsetDateTime,
  ZonedDateTime,
  ZoneId,
} from '@js-joda/core';

type Wire<TScalar extends string> = string & { readonly __scalar: TScalar };

export type DateTimeWire = Wire<'DateTime'>;
export type LocalDateWire = Wire<'LocalDate'>;
export type LocalTimeWire = Wire<'LocalTime'>;
export type LocalDateTimeWire = Wire<'LocalDateTime'>;
export type DurationWire = Wire<'Duration'>;

export function parseInstant(value: DateTimeWire | string): Instant {
  return OffsetDateTime.parse(value).toInstant();
}

export function serializeInstant(value: Instant): DateTimeWire {
  return value.toString() as DateTimeWire;
}

export function parseLocalDate(value: LocalDateWire | string): LocalDate {
  return LocalDate.parse(value);
}

export function serializeLocalDate(value: LocalDate): LocalDateWire {
  return value.toString() as LocalDateWire;
}

export function parseLocalTime(value: LocalTimeWire | string): LocalTime {
  return LocalTime.parse(value);
}

export function serializeLocalTime(value: LocalTime): LocalTimeWire {
  return formatWireTime(value) as LocalTimeWire;
}

export function parseLocalDateTime(value: LocalDateTimeWire | string): LocalDateTime {
  return LocalDateTime.parse(value);
}

export function serializeLocalDateTime(value: LocalDateTime): LocalDateTimeWire {
  return `${value.toLocalDate().toString()}T${formatWireTime(value.toLocalTime())}` as LocalDateTimeWire;
}

function formatWireTime(value: LocalTime): string {
  const base = [value.hour(), value.minute(), value.second()].map((part) => String(part).padStart(2, '0')).join(':');
  const nanos = value.nano();

  return nanos === 0 ? base : `${base}.${String(nanos).padStart(9, '0').replace(/0+$/, '')}`;
}

export function parseDuration(value: DurationWire | string): Duration {
  return Duration.parse(value);
}

const secondsPerMinute = 60;
const secondsPerHour = 60 * secondsPerMinute;
const secondsPerDay = 24 * secondsPerHour;

export function serializeDuration(value: Duration): DurationWire {
  if (value.isZero()) {
    return 'PT0S' as DurationWire;
  }

  const absolute = value.abs();
  const totalSeconds = absolute.seconds();
  const days = Math.floor(totalSeconds / secondsPerDay);
  const hours = Math.floor((totalSeconds % secondsPerDay) / secondsPerHour);
  const minutes = Math.floor((totalSeconds % secondsPerHour) / secondsPerMinute);
  const seconds = totalSeconds % secondsPerMinute;
  const nanos = absolute.nano();

  const fraction = nanos === 0 ? '' : `.${String(nanos).padStart(9, '0').replace(/0+$/, '')}`;
  const time = [
    hours ? `${hours}H` : '',
    minutes ? `${minutes}M` : '',
    seconds || nanos ? `${seconds}${fraction}S` : '',
  ].join('');

  return `${value.isNegative() ? '-' : ''}P${days ? `${days}D` : ''}${time ? `T${time}` : ''}` as DurationWire;
}

export function toZonedDateTime(value: Instant, zoneId?: string): ZonedDateTime {
  return ZonedDateTime.ofInstant(value, zoneId ? ZoneId.of(zoneId) : ZoneId.systemDefault());
}
