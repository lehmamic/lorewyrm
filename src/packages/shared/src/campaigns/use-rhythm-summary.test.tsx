import { LocalTime } from '@js-joda/core';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { Locale } from '../i18n/locale';
import { Providers } from '../test/render-app';
import { MonthWeek, type RhythmDraft, RhythmKind, Weekday } from './rhythm-draft';
import { useRhythmSummary } from './use-rhythm-summary';

const monthly: RhythmDraft = {
  kind: RhythmKind.Monthly,
  slots: [{ day: Weekday.Friday, time: LocalTime.of(19, 30), weeks: [MonthWeek.Third, MonthWeek.First] }],
};

const weekly: RhythmDraft = {
  kind: RhythmKind.Weekly,
  slots: [
    { day: Weekday.Tuesday, time: LocalTime.of(18, 0), weeks: [] },
    { day: Weekday.Saturday, time: LocalTime.of(14, 0), weeks: [] },
  ],
};

function summarize(rhythm: RhythmDraft, locale: Locale) {
  const wrapper = ({ children }: { children: ReactNode }) => <Providers locale={locale}>{children}</Providers>;

  return renderHook(() => useRhythmSummary()(rhythm), { wrapper });
}

describe('useRhythmSummary', () => {
  it.each([
    [weekly, 'Every Tuesday at 06:00 PM and every Saturday at 02:00 PM'],
    [monthly, 'Every first and third Friday of the month at 07:30 PM'],
    [{ kind: RhythmKind.ByArrangement, slots: [] }, 'By arrangement'],
  ])('describes a rhythm in English', async (rhythm, expected) => {
    const { result } = summarize(rhythm, Locale.English);

    await waitFor(() => expect(result.current).toBe(expected));
  });

  it('describes a rhythm in German', async () => {
    const { result } = summarize(monthly, Locale.German);

    await waitFor(() => expect(result.current).toBe('Jeden ersten und dritten Freitag im Monat um 19:30'));
  });
});
