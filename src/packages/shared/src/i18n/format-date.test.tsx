import { Duration, Instant, LocalDate, LocalDateTime, LocalTime } from '@js-joda/core';
import { setupI18n } from '@lingui/core';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { DateStyle } from '@lorewyrm/design-system';

import { Providers } from '../test/render-app';
import { createDateFormat, useDateFormat } from './format-date';
import { loadSharedMessages } from './load-messages';
import { Locale } from './locale';

async function formatFor(locale: Locale) {
  const messages = await loadSharedMessages(locale);
  return createDateFormat(setupI18n({ locale, messages: { [locale]: messages } }));
}

describe('format-date', () => {
  it('formats in English', async () => {
    const format = await formatFor(Locale.English);

    expect(format.formatDate(LocalDate.of(2027, 1, 15))).toBe('Fri, Jan 15, 2027');
    expect(format.formatDate(LocalDate.of(2027, 1, 15), DateStyle.Long)).toBe('Friday, January 15, 2027');
    expect(format.formatTime(LocalTime.of(19, 30))).toBe('07:30 PM');
    expect(format.formatDateTime(LocalDateTime.of(2027, 1, 15, 19, 30))).toBe('Fri, Jan 15, 2027, 07:30 PM');
    expect(format.formatInstant(Instant.parse('2027-01-15T18:30:00Z'), 'Europe/Zurich')).toBe(
      'Fri, Jan 15, 2027, 07:30 PM',
    );
    expect(format.formatDuration(Duration.ofMinutes(90))).toBe('1 h 30 min');
    expect(format.formatDuration(Duration.ofHours(26))).toBe('1 d 2 h');
    expect(format.formatDuration(Duration.ZERO)).toBe('0 min');
    expect(format.formatDuration(Duration.ofMinutes(-15))).toBe('-15 min');
  });

  it('formats in German', async () => {
    const format = await formatFor(Locale.German);

    expect(format.formatDate(LocalDate.of(2027, 1, 15))).toBe('Fr., 15. Jan. 2027');
    expect(format.formatDate(LocalDate.of(2027, 1, 15), DateStyle.Long)).toBe('Freitag, 15. Januar 2027');
    expect(format.formatTime(LocalTime.of(19, 30))).toBe('19:30');
    expect(format.formatDateTime(LocalDateTime.of(2027, 1, 15, 19, 30))).toBe('Fr., 15. Jan. 2027, 19:30');
    expect(format.formatInstant(Instant.parse('2027-07-15T17:30:00Z'), 'Europe/Zurich')).toBe(
      'Do., 15. Juli 2027, 19:30',
    );
    expect(format.formatDuration(Duration.ofMinutes(90))).toBe('1 Std. 30 Min.');
    expect(format.formatDuration(Duration.ofDays(2))).toBe('2 T.');
  });

  it('follows the active locale of the app', async () => {
    const wrapper = ({ children }: { children: ReactNode }) => <Providers locale={Locale.German}>{children}</Providers>;
    const { result } = renderHook(() => useDateFormat(), { wrapper });

    await waitFor(() => expect(result.current).not.toBeNull());

    expect(result.current.formatDate(LocalDate.of(2027, 1, 15))).toBe('Fr., 15. Jan. 2027');
    expect(result.current.formatDuration(Duration.ofMinutes(45))).toBe('45 Min.');
  });
});
