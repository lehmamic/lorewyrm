import { LocalDate, LocalDateTime, LocalTime } from '@js-joda/core';
import { describe, expect, it } from 'vitest';

import { byArrangement, MonthWeek, type RhythmDraft, RhythmKind, Weekday } from '../campaigns/rhythm-draft';
import { usualDateOn } from './usual-date';

const slot = (day: Weekday, hour: number, ...weeks: MonthWeek[]) => ({ day, time: LocalTime.of(hour, 0), weeks });
const monthly: RhythmDraft = {
  kind: RhythmKind.Monthly,
  slots: [
    slot(Weekday.Saturday, 14, MonthWeek.First),
    slot(Weekday.Saturday, 19, MonthWeek.Third),
    slot(Weekday.Saturday, 10, MonthWeek.Last),
  ],
};
const weekly: RhythmDraft = {
  kind: RhythmKind.Weekly,
  slots: [slot(Weekday.Saturday, 19), slot(Weekday.Saturday, 10)],
};
const timeOn = (rhythm: RhythmDraft, day: string, now = '2027-01-01T00:00') =>
  usualDateOn(rhythm, LocalDate.parse(day), LocalDateTime.parse(now)).toString();

describe('usualDateOn', () => {
  it.each([
    ['2027-01-02', '2027-01-02T14:00'],
    ['2027-01-16', '2027-01-16T19:00'],
    ['2027-01-30', '2027-01-30T10:00'],
    ['2027-02-27', '2027-02-27T10:00'],
  ])('takes the time of the slot in the week of %s', (day, expected) => {
    expect(timeOn(monthly, day)).toBe(expected);
  });

  it('takes the first time of the day that is still to come', () => {
    expect(timeOn(weekly, '2027-01-02')).toBe('2027-01-02T10:00');
    expect(timeOn(weekly, '2027-01-02', '2027-01-02T12:00')).toBe('2027-01-02T19:00');
    expect(timeOn(weekly, '2027-01-02', '2027-01-02T21:00')).toBe('2027-01-02T19:00');
  });

  it('takes a time of the rhythm on another weekday, and the evening without a rhythm', () => {
    expect(timeOn(weekly, '2027-01-05')).toBe('2027-01-05T10:00');
    expect(timeOn(byArrangement, '2027-01-05')).toBe('2027-01-05T19:00');
  });
});
