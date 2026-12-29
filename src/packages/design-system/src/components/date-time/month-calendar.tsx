import type { LocalDate } from '@js-joda/core';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { AnchorHTMLAttributes, ReactElement } from 'react';
import {
  cloneElement,
  isValidElement,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';

import { Button } from '../core/button';
import { ControlSize } from '../core/control-size';
import { IconButton } from '../core/icon-button';
import { Tone } from '../core/tone';
import { DateStyle, formatMonthYear, weekdayNames } from './date-format';
import { isSameMonth, isWeekend, monthGrid, startOfMonth, today as currentDate, type WeekStartsOn } from './date-utils';
import {
  MonthAddButton,
  MonthDay,
  MonthDayContent,
  MonthDayNumber,
  MonthEntry,
  MonthEntryIcon,
  MonthEntrySlot,
  MonthEntryText,
  MonthEntryTime,
  MonthHeader,
  MonthName,
  MonthRoot,
  MonthTable,
  MonthWeekday,
} from './month-calendar.styled';

export type MonthCalendarDayAction = {
  label: (date: LocalDate) => string;
  isAvailable: (date: LocalDate) => boolean;
  onSelect: (date: LocalDate, trigger: HTMLButtonElement) => void;
};

export type MonthCalendarProps = {
  month: LocalDate;
  onMonthChange: (month: LocalDate) => void;
  previousMonthLabel: string;
  nextMonthLabel: string;
  todayLabel: string;
  locale?: string;
  weekStartsOn?: WeekStartsOn;
  renderDay: (date: LocalDate) => ReactNode;
  dayAction?: MonthCalendarDayAction;
};

type PendingFocus = { date: LocalDate; step: number };

export function MonthCalendar({
  month,
  onMonthChange,
  previousMonthLabel,
  nextMonthLabel,
  todayLabel,
  locale,
  weekStartsOn = 1,
  renderDay,
  dayAction,
}: MonthCalendarProps) {
  const labelId = useId();
  const tableRef = useRef<HTMLTableElement>(null);
  const previousRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const pendingFocus = useRef<PendingFocus | null>(null);
  const [focused, setFocused] = useState<LocalDate | null>(null);
  const today = currentDate();
  const first = startOfMonth(month);
  const weeks = monthGrid(first, weekStartsOn);
  const shortNames = weekdayNames(locale, weekStartsOn, DateStyle.Short);
  const longNames = weekdayNames(locale, weekStartsOn, DateStyle.Long);
  const isAvailable = (date: LocalDate) =>
    Boolean(dayAction && isSameMonth(date, first) && dayAction.isAvailable(date));
  const available = weeks.flat().filter(isAvailable);
  const tabStop = [focused, today].find((date) => date && isAvailable(date)) ?? available[0];

  const focusDay = (date: LocalDate) => {
    setFocused(date);
    tableRef.current?.querySelector<HTMLButtonElement>(`[data-date="${date.toString()}"]`)?.focus();
  };

  useEffect(() => {
    const pending = pendingFocus.current;

    if (!pending || !isSameMonth(pending.date, month)) {
      return;
    }

    pendingFocus.current = null;
    const distance = (date: LocalDate) => Math.abs(date.dayOfMonth() - pending.date.dayOfMonth());
    const [closest] = available.toSorted((a, b) => distance(a) - distance(b));

    if (closest) {
      focusDay(closest);
    } else {
      (pending.step < 0 ? previousRef : nextRef).current?.focus();
    }
  });

  const moveWithin = (from: LocalDate, key: string): LocalDate | undefined => {
    const week = weeks.find((days) => days.some((date) => date.equals(from))) ?? [];
    const sameWeekday = available.filter((date) => date.dayOfWeek() === from.dayOfWeek());
    const moves: Record<string, () => LocalDate | undefined> = {
      ArrowLeft: () => available.findLast((date) => date.isBefore(from)),
      ArrowRight: () => available.find((date) => date.isAfter(from)),
      ArrowUp: () => sameWeekday.findLast((date) => date.isBefore(from)),
      ArrowDown: () => sameWeekday.find((date) => date.isAfter(from)),
      Home: () => week.find(isAvailable),
      End: () => week.findLast(isAvailable),
    };

    return moves[key]?.();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, date: LocalDate) => {
    const monthSteps: Record<string, number> = { PageUp: -1, PageDown: 1 };
    const step = monthSteps[event.key];

    if (step) {
      event.preventDefault();
      const target = date.plusMonths(step);
      pendingFocus.current = { date: target, step };
      onMonthChange(startOfMonth(target));
      return;
    }

    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      const next = moveWithin(date, event.key);

      if (next) {
        focusDay(next);
      }
    }
  };

  return (
    <MonthRoot>
      <MonthHeader>
        <IconButton
          ref={previousRef}
          label={previousMonthLabel}
          icon={<ChevronLeft aria-hidden />}
          onClick={() => onMonthChange(first.minusMonths(1))}
        />
        <MonthName id={labelId} aria-live="polite">
          {formatMonthYear(first, locale)}
        </MonthName>
        <IconButton
          ref={nextRef}
          label={nextMonthLabel}
          icon={<ChevronRight aria-hidden />}
          onClick={() => onMonthChange(first.plusMonths(1))}
        />
        <Button size={ControlSize.Small} onClick={() => onMonthChange(startOfMonth(today))}>
          {todayLabel}
        </Button>
      </MonthHeader>
      <MonthTable ref={tableRef} aria-labelledby={labelId}>
        <thead>
          <tr>
            {shortNames.map((name, index) => (
              <MonthWeekday key={longNames[index]} scope="col" abbr={longNames[index]} aria-label={longNames[index]}>
                {name}
              </MonthWeekday>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]!.toString()}>
              {week.map((date) => {
                const isToday = date.equals(today);
                const content = renderDay(date);

                return (
                  <MonthDay
                    key={date.toString()}
                    data-outside={!isSameMonth(date, first)}
                    data-weekend={isWeekend(date)}
                    aria-current={isToday ? 'date' : undefined}
                  >
                    {dayAction && isAvailable(date) && (
                      <MonthAddButton
                        type="button"
                        data-date={date.toString()}
                        aria-label={dayAction.label(date)}
                        tabIndex={tabStop && date.equals(tabStop) ? 0 : -1}
                        onFocus={() => setFocused(date)}
                        onKeyDown={(event) => onKeyDown(event, date)}
                        onClick={(event) => dayAction.onSelect(date, event.currentTarget)}
                      >
                        <Plus aria-hidden />
                      </MonthAddButton>
                    )}
                    <MonthDayNumber data-today={isToday}>{date.dayOfMonth()}</MonthDayNumber>
                    {content && <MonthDayContent>{content}</MonthDayContent>}
                  </MonthDay>
                );
              })}
            </tr>
          ))}
        </tbody>
      </MonthTable>
    </MonthRoot>
  );
}

export type MonthCalendarEntryProps = AnchorHTMLAttributes<HTMLElement> & {
  tone?: Tone;
  icon: ReactNode;
  time: string;
  isTentative?: boolean;
  asChild?: boolean;
};

export function MonthCalendarEntry({
  tone = Tone.Neutral,
  icon,
  time,
  isTentative = false,
  asChild,
  children,
  ...props
}: MonthCalendarEntryProps) {
  const parts = (title: ReactNode) => (
    <>
      <MonthEntryIcon $tone={tone}>{icon}</MonthEntryIcon>
      <MonthEntryTime>{time}</MonthEntryTime>
      {/* Keeps time and title two words for screen readers and speech input. */}{' '}
      <MonthEntryText>{title}</MonthEntryText>
    </>
  );

  if (asChild && isValidElement(children)) {
    const child = children as ReactElement<{ children?: ReactNode }>;

    return (
      <MonthEntrySlot $tone={tone} data-tentative={isTentative} {...props}>
        {cloneElement(child, undefined, parts(child.props.children))}
      </MonthEntrySlot>
    );
  }

  return (
    <MonthEntry $tone={tone} data-tentative={isTentative} {...props}>
      {parts(children)}
    </MonthEntry>
  );
}
