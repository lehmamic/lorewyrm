import type { Duration, Instant, LocalDate, LocalDateTime, LocalTime } from '@js-joda/core';
import type { I18n } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import { useLingui } from '@lingui/react';
import { useMemo } from 'react';

import { DateStyle, formatLocalDate, formatLocalDateTime, formatLocalTime } from '@lorewyrm/design-system';

import { toZonedDateTime } from '../relay/scalars';

export type DateFormat = {
  formatDate: (value: LocalDate, style?: DateStyle) => string;
  formatTime: (value: LocalTime) => string;
  formatDateTime: (value: LocalDateTime) => string;
  formatInstant: (value: Instant, zoneId?: string) => string;
  formatDuration: (value: Duration) => string;
};

const secondsPerMinute = 60;
const minutesPerHour = 60;
const minutesPerDay = 24 * minutesPerHour;

function formatDuration(i18n: I18n, value: Duration): string {
  const totalMinutes = Math.floor(value.abs().seconds() / secondsPerMinute);
  const days = Math.floor(totalMinutes / minutesPerDay);
  const hours = Math.floor((totalMinutes % minutesPerDay) / minutesPerHour);
  const minutes = totalMinutes % minutesPerHour;

  const parts = [
    days ? i18n._(msg`${days} d`) : '',
    hours ? i18n._(msg`${hours} h`) : '',
    minutes || (!days && !hours) ? i18n._(msg`${minutes} min`) : '',
  ].filter(Boolean);

  return `${value.isNegative() && totalMinutes > 0 ? '-' : ''}${parts.join(' ')}`;
}

export function createDateFormat(i18n: I18n, locale: string = i18n.locale): DateFormat {
  return {
    formatDate: (value, style = DateStyle.Short) => formatLocalDate(value, locale, style),
    formatTime: (value) => formatLocalTime(value, locale),
    formatDateTime: (value) => formatLocalDateTime(value, locale),
    formatInstant: (value, zoneId) => formatLocalDateTime(toZonedDateTime(value, zoneId).toLocalDateTime(), locale),
    formatDuration: (value) => formatDuration(i18n, value),
  };
}

export function useDateFormat(): DateFormat {
  const { i18n } = useLingui();
  const locale = i18n.locale;

  return useMemo(() => createDateFormat(i18n, locale), [i18n, locale]);
}
