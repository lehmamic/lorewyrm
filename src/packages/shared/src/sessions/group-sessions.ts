import type { LocalDateTime } from '@js-joda/core';

import { parseLocalDateTime } from '../relay/scalars';
import { SessionStatus } from './session-status';

type DatedSession = { readonly status: string; readonly date?: string | null };

function compareDates(first: DatedSession, second: DatedSession): number {
  if (!first.date || !second.date) {
    return Number(!first.date) - Number(!second.date);
  }

  return parseLocalDateTime(first.date).compareTo(parseLocalDateTime(second.date));
}

function isPast({ status, date }: DatedSession, now: LocalDateTime): boolean {
  return (
    status === SessionStatus.Played ||
    (Boolean(date) && parseLocalDateTime(date!).toLocalDate().isBefore(now.toLocalDate()))
  );
}

export function groupSessions<T extends DatedSession>(sessions: readonly T[], now: LocalDateTime) {
  return {
    upcoming: sessions.filter((session) => !isPast(session, now)).sort(compareDates),
    past: sessions.filter((session) => isPast(session, now)).sort((first, second) => compareDates(second, first)),
  };
}

export function openSessions<T extends DatedSession>(sessions: readonly T[], now: LocalDateTime): T[] {
  const { upcoming, past } = groupSessions(sessions, now);

  return [...upcoming, ...past].filter(({ status }) => status !== SessionStatus.Played);
}
