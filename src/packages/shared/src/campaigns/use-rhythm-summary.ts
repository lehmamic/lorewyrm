import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

import { useDateFormat } from '../i18n/format-date';
import { MonthWeek, monthWeeks, type RhythmDraft, RhythmKind, Weekday } from './rhythm-draft';

export function useRhythmSummary() {
  const { t, i18n } = useLingui();
  const { formatTime } = useDateFormat();

  return useCallback(
    (rhythm: RhythmDraft): string => {
      const dayNames: Record<Weekday, string> = {
        MONDAY: t`Monday`,
        TUESDAY: t`Tuesday`,
        WEDNESDAY: t`Wednesday`,
        THURSDAY: t`Thursday`,
        FRIDAY: t`Friday`,
        SATURDAY: t`Saturday`,
        SUNDAY: t`Sunday`,
      };
      const weekNames: Record<MonthWeek, string> = {
        FIRST: t`first`,
        SECOND: t`second`,
        THIRD: t`third`,
        FOURTH: t`fourth`,
        LAST: t`last`,
      };
      const list = new Intl.ListFormat(i18n.locale, { type: 'conjunction' });

      if (rhythm.kind === RhythmKind.ByArrangement || rhythm.slots.length === 0) {
        return t`By arrangement`;
      }

      const parts = rhythm.slots.map((slot) => {
        const day = dayNames[slot.day];
        const time = slot.time ? formatTime(slot.time) : '–';

        if (rhythm.kind === RhythmKind.Weekly) {
          return t`every ${day} at ${time}`;
        }

        const weeks = list.format(
          monthWeeks.filter((week) => slot.weeks.includes(week)).map((week) => weekNames[week]),
        );

        return t`every ${weeks} ${day} of the month at ${time}`;
      });

      const summary = list.format(parts);

      return summary.charAt(0).toUpperCase() + summary.slice(1);
    },
    [t, i18n.locale, formatTime],
  );
}
