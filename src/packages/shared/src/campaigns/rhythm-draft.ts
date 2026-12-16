import { LocalTime } from '@js-joda/core';

import { parseLocalTime, serializeLocalTime } from '../relay/scalars';

export const RhythmKind = {
  ByArrangement: 'BY_ARRANGEMENT' as RhythmKind,
  Weekly: 'WEEKLY' as RhythmKind,
  Monthly: 'MONTHLY' as RhythmKind,
};
export type RhythmKind = 'BY_ARRANGEMENT' | 'WEEKLY' | 'MONTHLY';

export const Weekday = {
  Monday: 'MONDAY' as Weekday,
  Tuesday: 'TUESDAY' as Weekday,
  Wednesday: 'WEDNESDAY' as Weekday,
  Thursday: 'THURSDAY' as Weekday,
  Friday: 'FRIDAY' as Weekday,
  Saturday: 'SATURDAY' as Weekday,
  Sunday: 'SUNDAY' as Weekday,
};
export type Weekday = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';

export const weekdays: Weekday[] = Object.values(Weekday);

export const MonthWeek = {
  First: 'FIRST' as MonthWeek,
  Second: 'SECOND' as MonthWeek,
  Third: 'THIRD' as MonthWeek,
  Fourth: 'FOURTH' as MonthWeek,
  Last: 'LAST' as MonthWeek,
};
export type MonthWeek = 'FIRST' | 'SECOND' | 'THIRD' | 'FOURTH' | 'LAST';

export const monthWeeks: MonthWeek[] = Object.values(MonthWeek);

export const maxRhythmSlots = 7;

export type RhythmSlotDraft = {
  day: Weekday;
  time: LocalTime | null;
  weeks: MonthWeek[];
};

export type RhythmDraft = {
  kind: RhythmKind;
  slots: RhythmSlotDraft[];
};

export function newRhythmSlot(): RhythmSlotDraft {
  return { day: Weekday.Friday, time: LocalTime.of(19, 0), weeks: [MonthWeek.First] };
}

export const byArrangement: RhythmDraft = { kind: RhythmKind.ByArrangement, slots: [] };

type RhythmData = {
  readonly kind: string;
  readonly slots: ReadonlyArray<{ readonly day: string; readonly time: string; readonly weeks: ReadonlyArray<string> }>;
};

export function rhythmDraftOf(rhythm: RhythmData): RhythmDraft {
  return {
    kind: rhythm.kind as RhythmKind,
    slots: rhythm.slots.map((slot) => ({
      day: slot.day as Weekday,
      time: parseLocalTime(slot.time),
      weeks: slot.weeks.map((week) => week as MonthWeek),
    })),
  };
}

export function isRhythmValid(rhythm: RhythmDraft): boolean {
  if (rhythm.kind === RhythmKind.ByArrangement) {
    return true;
  }

  return (
    rhythm.slots.length > 0 &&
    rhythm.slots.length <= maxRhythmSlots &&
    rhythm.slots.every((slot) => slot.time !== null && (rhythm.kind !== RhythmKind.Monthly || slot.weeks.length > 0))
  );
}

export function toRhythmInput(rhythm: RhythmDraft) {
  const hasSlots = rhythm.kind !== RhythmKind.ByArrangement;

  return {
    kind: rhythm.kind,
    slots: hasSlots
      ? rhythm.slots.map((slot) => ({
          day: slot.day,
          time: serializeLocalTime(slot.time ?? LocalTime.of(19, 0)),
          weeks: rhythm.kind === RhythmKind.Monthly ? slot.weeks : [],
        }))
      : [],
  };
}
