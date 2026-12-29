import { type LocalDate, type LocalDateTime, LocalTime } from '@js-joda/core';

import { MonthWeek, monthWeeks, type RhythmDraft, type RhythmSlotDraft, weekdays } from '../campaigns/rhythm-draft';

const daysPerWeek = 7;

function isInWeekOf({ weeks }: RhythmSlotDraft, day: LocalDate): boolean {
  const week = monthWeeks[Math.floor((day.dayOfMonth() - 1) / daysPerWeek)]!;
  const isLast = day.plusWeeks(1).month() !== day.month();

  return (
    weeks.length === 0 ||
    (week !== MonthWeek.Last && weeks.includes(week)) ||
    (isLast && weeks.includes(MonthWeek.Last))
  );
}

export function usualDateOn({ slots }: RhythmDraft, day: LocalDate, now: LocalDateTime): LocalDateTime {
  const ofWeekday = slots.filter((slot) => slot.day === weekdays[day.dayOfWeek().value() - 1]);
  const closest = [ofWeekday.filter((slot) => isInWeekOf(slot, day)), ofWeekday, slots].find(
    ({ length }) => length > 0,
  );
  const dates = (closest ?? [])
    .map(({ time }) => day.atTime(time ?? LocalTime.of(19, 0)))
    .sort((first, second) => first.compareTo(second));

  return dates.find((date) => date.isAfter(now)) ?? dates.at(-1) ?? day.atTime(LocalTime.of(19, 0));
}
