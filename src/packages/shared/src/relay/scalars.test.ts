import { Duration, Instant, LocalDate, LocalDateTime, LocalTime } from '@js-joda/core';
import { describe, expect, it } from 'vitest';

import {
  parseDuration,
  parseInstant,
  parseLocalDate,
  parseLocalDateTime,
  parseLocalTime,
  serializeDuration,
  serializeInstant,
  serializeLocalDate,
  serializeLocalDateTime,
  serializeLocalTime,
  toZonedDateTime,
} from './scalars';

describe('scalars', () => {
  it('reads and writes DateTime as an Instant', () => {
    const instant = parseInstant('2026-12-15T18:30:00Z');

    expect(instant).toEqual(Instant.parse('2026-12-15T18:30:00Z'));
    expect(serializeInstant(instant)).toBe('2026-12-15T18:30:00Z');
    expect(parseInstant('2026-12-15T19:30:00+01:00')).toEqual(instant);
    expect(serializeInstant(parseInstant('2026-12-15T18:30:00.123Z'))).toBe('2026-12-15T18:30:00.123Z');
  });

  it('reads and writes LocalDate', () => {
    expect(parseLocalDate('2026-12-15')).toEqual(LocalDate.of(2026, 12, 15));
    expect(serializeLocalDate(LocalDate.of(2026, 12, 15))).toBe('2026-12-15');
  });

  it('writes LocalTime and LocalDateTime with seconds', () => {
    expect(parseLocalTime('19:00:00')).toEqual(LocalTime.of(19, 0));
    expect(serializeLocalTime(LocalTime.of(19, 0))).toBe('19:00:00');
    expect(serializeLocalTime(parseLocalTime('19:00:00.5'))).toBe('19:00:00.5');
    expect(parseLocalDateTime('2026-12-15T19:00:00')).toEqual(LocalDateTime.of(2026, 12, 15, 19, 0));
    expect(serializeLocalDateTime(LocalDateTime.of(2026, 12, 15, 19, 0))).toBe('2026-12-15T19:00:00');
  });

  it('reads and writes Duration like the server', () => {
    expect(parseDuration('PT1H30M')).toEqual(Duration.ofMinutes(90));
    expect(serializeDuration(Duration.ofMinutes(90))).toBe('PT1H30M');
    expect(serializeDuration(parseDuration('P1DT2H'))).toBe('P1DT2H');
    expect(serializeDuration(parseDuration('-PT15M'))).toBe('-PT15M');
    expect(serializeDuration(Duration.ofMillis(1500))).toBe('PT1.5S');
    expect(serializeDuration(Duration.ofDays(2))).toBe('P2D');
    expect(serializeDuration(Duration.ZERO)).toBe('PT0S');
  });

  it('rejects malformed values', () => {
    expect(() => parseInstant('2026-12-15T18:30:00')).toThrow();
    expect(() => parseLocalDate('15.12.2026')).toThrow();
    expect(() => parseLocalTime('25:00:00')).toThrow();
    expect(() => parseDuration('90 minutes')).toThrow();
  });

  it('places an instant in a time zone across a daylight saving switch', () => {
    const before = toZonedDateTime(parseInstant('2026-03-29T00:30:00Z'), 'Europe/Zurich');
    const after = toZonedDateTime(parseInstant('2026-03-29T01:30:00Z'), 'Europe/Zurich');

    expect(before.toLocalDateTime()).toEqual(LocalDateTime.of(2026, 3, 29, 1, 30));
    expect(after.toLocalDateTime()).toEqual(LocalDateTime.of(2026, 3, 29, 3, 30));
    expect(after.offset().totalSeconds()).toBe(2 * 60 * 60);
  });
});
