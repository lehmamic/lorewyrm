import { LocalDate, type LocalDateTime } from '@js-joda/core';
import { useLingui } from '@lingui/react/macro';
import { CalendarCheck, CalendarDays, CheckCheck, Vote } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { Link } from 'react-router';

import { formatMonthYear, Heading, HeadingSize, MonthCalendar, MonthCalendarEntry } from '@lorewyrm/design-system';

import type { RhythmDraft } from '../campaigns/rhythm-draft';
import { useDateFormat } from '../i18n/format-date';
import { useLocale } from '../i18n/locale-provider';
import { campaignSessionsPath } from '../routing/app-path';
import type { sessionList_session$key } from './__generated__/sessionList_session.graphql';
import { calendarEntriesOf, type CalendarEntry } from './calendar-entries';
import { NewSessionOnDayDialog } from './new-session-on-day-dialog';
import { SessionList } from './session-list';
import { SessionStatus, sessionStatusTone } from './session-status';
import { BelowCalendar, PhoneMonthList } from './sessions-calendar.styled';
import { useSessionLabels } from './use-session-labels';

const statusIcons = {
  [SessionStatus.Draft]: CalendarDays,
  [SessionStatus.DatePoll]: Vote,
  [SessionStatus.Scheduled]: CalendarCheck,
  [SessionStatus.Played]: CheckCheck,
};

type CalendarSessions = Parameters<typeof calendarEntriesOf>[0];

type SessionsCalendarProps<T> = {
  campaignId: string;
  sessions: readonly T[];
  month: LocalDate;
  search: string;
  rhythm: RhythmDraft;
  canEdit: boolean;
  isCreating: boolean;
  onMonthChange: (month: LocalDate) => void;
  onCreate: (date: LocalDateTime) => Promise<void>;
  children: ReactNode;
};

export function SessionsCalendar<T extends CalendarSessions[number] & sessionList_session$key[number]>({
  campaignId,
  sessions,
  month,
  search,
  rhythm,
  canEdit,
  isCreating,
  onMonthChange,
  onCreate,
  children,
}: SessionsCalendarProps<T>) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { formatDate, formatTime } = useDateFormat();
  const { statusLabel } = useSessionLabels();
  const today = LocalDate.now();
  const [chosen, setChosen] = useState<{ day: LocalDate; trigger: HTMLButtonElement } | null>(null);
  const entries = useMemo(() => calendarEntriesOf(sessions), [sessions]);

  const byId = new Map(sessions.map((session) => [session.id, session]));
  const allEntries = [...entries.values()].flat();
  const shownIds = new Set(allEntries.map((entry) => entry.sessionId));
  const monthEntries = allEntries.filter(
    (entry) => entry.date.year() === month.year() && entry.date.monthValue() === month.monthValue(),
  );
  const ofMonth = [...new Set(monthEntries.map((entry) => entry.sessionId))].map((id) => byId.get(id)!);
  const undated = sessions.filter((session) => !shownIds.has(session.id));
  const monthName = formatMonthYear(month, locale);

  const renderEntry = ({ sessionId, title, status, date, isTentative }: CalendarEntry) => {
    const Icon = statusIcons[status as SessionStatus];
    const time = formatTime(date.toLocalTime());

    return (
      <MonthCalendarEntry
        key={`${sessionId}:${date.toString()}`}
        asChild
        tone={sessionStatusTone(status)}
        icon={<Icon aria-hidden />}
        time={time}
        isTentative={isTentative}
      >
        <Link
          to={campaignSessionsPath(campaignId, sessionId, search)}
          // Starts with what the chip shows, for those who speak what they see.
          aria-label={`${time} ${title}, ${statusLabel(status)}, ${formatDate(date.toLocalDate())}`}
          title={title}
        >
          {title}
        </Link>
      </MonthCalendarEntry>
    );
  };

  return (
    <>
      <MonthCalendar
        month={month}
        onMonthChange={onMonthChange}
        previousMonthLabel={t`Previous month`}
        nextMonthLabel={t`Next month`}
        todayLabel={t`Today`}
        locale={locale}
        renderDay={(day) => entries.get(day.toString())?.map(renderEntry) ?? null}
        dayAction={
          canEdit
            ? {
                label: (day) => {
                  const date = formatDate(day);
                  return t`New session on ${date}`;
                },
                isAvailable: (day) => !day.isBefore(today) && !entries.has(day.toString()),
                onSelect: (day, trigger) => setChosen({ day, trigger }),
              }
            : undefined
        }
      />
      {ofMonth.length > 0 && (
        <PhoneMonthList aria-labelledby="month-sessions-heading">
          <Heading level={2} size={HeadingSize.Small} id="month-sessions-heading">
            {t`Sessions in ${monthName}`}
          </Heading>
          <SessionList label={t`Sessions in ${monthName}`} sessions={ofMonth} search={search} />
        </PhoneMonthList>
      )}
      <BelowCalendar>
        {undated.length > 0 && (
          <section aria-labelledby="undated-heading">
            <Heading level={2} size={HeadingSize.Small} id="undated-heading">
              {t`Without a date`}
            </Heading>
            <SessionList label={t`Without a date`} sessions={undated} search={search} />
          </section>
        )}
        {children}
      </BelowCalendar>
      {chosen && (
        <NewSessionOnDayDialog
          day={chosen.day}
          rhythm={rhythm}
          isProcessing={isCreating}
          onCreate={onCreate}
          onClose={() => setChosen(null)}
          onReturnFocus={() => chosen.trigger.focus()}
        />
      )}
    </>
  );
}
