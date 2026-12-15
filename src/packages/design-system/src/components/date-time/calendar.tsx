import { LocalDate } from '@js-joda/core';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { type KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from 'react';

import { ControlSize } from '../core/control-size';
import { IconButton } from '../core/icon-button';
import {
  CalendarCell,
  CalendarDay,
  CalendarGrid,
  CalendarHeader,
  CalendarMonthLabel,
  CalendarRoot,
  CalendarWeekday,
} from './calendar.styled';
import { DateStyle, formatLocalDate, formatMonthYear, weekdayNames } from './date-format';
import {
  clampDate,
  endOfWeek,
  isSameMonth,
  isWeekend,
  isWithinRange,
  monthGrid,
  startOfMonth,
  startOfWeek,
  today as currentDate,
  type WeekStartsOn,
} from './date-utils';

export type CalendarProps = {
  value?: LocalDate | null;
  onChange?: (value: LocalDate) => void;
  previousMonthLabel: string;
  nextMonthLabel: string;
  locale?: string;
  weekStartsOn?: WeekStartsOn;
  min?: LocalDate | null;
  max?: LocalDate | null;
  isDateDisabled?: (value: LocalDate) => boolean;
  defaultMonth?: LocalDate | null;
  autoFocus?: boolean;
  'aria-label'?: string;
};

function initialFocus(
  value: LocalDate | null | undefined,
  defaultMonth: LocalDate | null | undefined,
  min?: LocalDate | null,
  max?: LocalDate | null,
): LocalDate {
  return value ?? clampDate(defaultMonth ?? currentDate(), min, max);
}

export function Calendar({
  value,
  onChange,
  previousMonthLabel,
  nextMonthLabel,
  locale,
  weekStartsOn = 1,
  min,
  max,
  isDateDisabled,
  defaultMonth,
  autoFocus,
  'aria-label': ariaLabel,
}: CalendarProps) {
  const [focusedDate, setFocusedDate] = useState<LocalDate>(() => initialFocus(value, defaultMonth, min, max));
  const [visibleMonth, setVisibleMonth] = useState<LocalDate>(() => startOfMonth(focusedDate));
  const gridRef = useRef<HTMLTableElement>(null);
  const shouldFocus = useRef(Boolean(autoFocus));
  const labelId = useId();
  const today = currentDate();
  const valueKey = value?.toString();

  useEffect(() => {
    if (valueKey) {
      const next = LocalDate.parse(valueKey);
      setFocusedDate(next);
      setVisibleMonth(startOfMonth(next));
    }
  }, [valueKey]);

  useEffect(() => {
    if (!shouldFocus.current) {
      return;
    }

    shouldFocus.current = false;
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${focusedDate.toString()}"]`)?.focus();
  }, [focusedDate, visibleMonth]);

  const weeks = useMemo(() => monthGrid(visibleMonth, weekStartsOn), [visibleMonth, weekStartsOn]);
  const shortNames = useMemo(() => weekdayNames(locale, weekStartsOn, DateStyle.Short), [locale, weekStartsOn]);
  const longNames = useMemo(() => weekdayNames(locale, weekStartsOn, DateStyle.Long), [locale, weekStartsOn]);

  const isDisabled = (date: LocalDate) => !isWithinRange(date, min, max) || Boolean(isDateDisabled?.(date));

  const moveFocus = (next: LocalDate) => {
    const target = clampDate(next, min, max);
    shouldFocus.current = true;
    setFocusedDate(target);

    if (!isSameMonth(target, visibleMonth)) {
      setVisibleMonth(startOfMonth(target));
    }
  };

  const showMonth = (offset: number) => {
    setVisibleMonth(visibleMonth.plusMonths(offset));
    setFocusedDate(clampDate(focusedDate.plusMonths(offset), min, max));
  };

  const select = (date: LocalDate) => {
    if (isDisabled(date)) {
      return;
    }

    setFocusedDate(date);
    onChange?.(date);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    const keyMoves: Record<string, () => LocalDate> = {
      ArrowLeft: () => focusedDate.minusDays(1),
      ArrowRight: () => focusedDate.plusDays(1),
      ArrowUp: () => focusedDate.minusWeeks(1),
      ArrowDown: () => focusedDate.plusWeeks(1),
      Home: () => startOfWeek(focusedDate, weekStartsOn),
      End: () => endOfWeek(focusedDate, weekStartsOn),
      PageUp: () => (event.shiftKey ? focusedDate.minusYears(1) : focusedDate.minusMonths(1)),
      PageDown: () => (event.shiftKey ? focusedDate.plusYears(1) : focusedDate.plusMonths(1)),
    };

    const move = keyMoves[event.key];

    if (move) {
      event.preventDefault();
      moveFocus(move());
      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      select(focusedDate);
    }
  };

  const tabStop = isSameMonth(focusedDate, visibleMonth) ? focusedDate : visibleMonth;
  const monthLabel = formatMonthYear(visibleMonth, locale);

  return (
    <CalendarRoot>
      <CalendarHeader>
        <IconButton
          label={previousMonthLabel}
          icon={<ChevronLeft aria-hidden />}
          size={ControlSize.Small}
          onClick={() => showMonth(-1)}
          disabled={Boolean(min && visibleMonth.minusMonths(1).isBefore(startOfMonth(min)))}
        />
        <CalendarMonthLabel id={labelId} aria-live="polite">
          {monthLabel}
        </CalendarMonthLabel>
        <IconButton
          label={nextMonthLabel}
          icon={<ChevronRight aria-hidden />}
          size={ControlSize.Small}
          onClick={() => showMonth(1)}
          disabled={Boolean(max && visibleMonth.plusMonths(1).isAfter(max))}
        />
      </CalendarHeader>
      <CalendarGrid
        ref={gridRef}
        role="grid"
        aria-labelledby={ariaLabel ? undefined : labelId}
        aria-label={ariaLabel}
        onKeyDown={onKeyDown}
      >
        <thead>
          <tr>
            {shortNames.map((name, index) => (
              <CalendarWeekday key={longNames[index]} scope="col" abbr={longNames[index]} aria-label={longNames[index]}>
                {name}
              </CalendarWeekday>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0].toString()}>
              {week.map((date) => {
                const selected = Boolean(value?.equals(date));
                const disabled = isDisabled(date);
                const isToday = date.equals(today);

                return (
                  <CalendarCell key={date.toString()} role="gridcell" aria-selected={selected}>
                    <CalendarDay
                      type="button"
                      data-date={date.toString()}
                      data-today={isToday}
                      data-selected={selected}
                      data-outside={!isSameMonth(date, visibleMonth)}
                      data-weekend={isWeekend(date)}
                      aria-disabled={disabled || undefined}
                      aria-current={isToday ? 'date' : undefined}
                      aria-label={formatLocalDate(date, locale, DateStyle.Long)}
                      tabIndex={date.equals(tabStop) ? 0 : -1}
                      onFocus={() => setFocusedDate(date)}
                      onClick={() => select(date)}
                    >
                      {date.dayOfMonth()}
                    </CalendarDay>
                  </CalendarCell>
                );
              })}
            </tr>
          ))}
        </tbody>
      </CalendarGrid>
    </CalendarRoot>
  );
}
