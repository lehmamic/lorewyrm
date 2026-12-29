import type { LocalDateTime } from '@js-joda/core';

import { parseLocalDateTime } from '../relay/scalars';
import { SessionStatus } from './session-status';

type CalendarSession = {
  readonly id: string;
  readonly title: string;
  readonly status: string;
  readonly date?: string | null;
  readonly proposals: ReadonlyArray<{ readonly date: string }>;
};

export type CalendarEntry = {
  sessionId: string;
  title: string;
  status: string;
  date: LocalDateTime;
  isTentative: boolean;
};

function datesOf({ status, date, proposals }: CalendarSession): readonly string[] {
  switch (status) {
    case SessionStatus.DatePoll:
      return proposals.map((proposal) => proposal.date);
    case SessionStatus.Scheduled:
    case SessionStatus.Played:
      return date ? [date] : [];
    default:
      return [];
  }
}

export function calendarEntriesOf(sessions: readonly CalendarSession[]): ReadonlyMap<string, CalendarEntry[]> {
  const entries: CalendarEntry[] = sessions
    .flatMap((session) =>
      datesOf(session).map((date) => ({
        sessionId: session.id,
        title: session.title,
        status: session.status,
        date: parseLocalDateTime(date),
        isTentative: session.status === SessionStatus.DatePoll,
      })),
    )
    .sort((first, second) => first.date.compareTo(second.date));

  const days = new Map<string, CalendarEntry[]>();

  for (const entry of entries) {
    const day = entry.date.toLocalDate().toString();
    days.set(day, [...(days.get(day) ?? []), entry]);
  }

  return days;
}
