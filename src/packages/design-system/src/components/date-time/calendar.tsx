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
import {
  addDays,
  addMonths,
  addYears,
  clampIsoDate,
  endOfWeek,
  formatIsoDate,
  formatMonthYear,
  type IsoDate,
  isSameMonth,
  isValidIsoDate,
  isWeekend,
  isWithinRange,
  monthGrid,
  startOfMonth,
  startOfWeek,
  todayIsoDate,
  weekdayNames,
  type WeekStartsOn,
} from './date-utils';

export type CalendarProps = {
  value?: IsoDate;
  onChange?: (value: IsoDate) => void;
  previousMonthLabel: string;
  nextMonthLabel: string;
  locale?: string;
  weekStartsOn?: WeekStartsOn;
  min?: IsoDate;
  max?: IsoDate;
  isDateDisabled?: (value: IsoDate) => boolean;
  defaultMonth?: IsoDate;
  autoFocus?: boolean;
  'aria-label'?: string;
};

function initialFocus(value: IsoDate | undefined, defaultMonth: IsoDate | undefined, min?: IsoDate, max?: IsoDate) {
  if (isValidIsoDate(value)) {
    return value;
  }

  return clampIsoDate(isValidIsoDate(defaultMonth) ? defaultMonth : todayIsoDate(), min, max);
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
  const [focusedDate, setFocusedDate] = useState<IsoDate>(() => initialFocus(value, defaultMonth, min, max));
  const [visibleMonth, setVisibleMonth] = useState<IsoDate>(() => startOfMonth(focusedDate));
  const gridRef = useRef<HTMLTableElement>(null);
  const shouldFocus = useRef(Boolean(autoFocus));
  const labelId = useId();
  const today = todayIsoDate();

  useEffect(() => {
    if (isValidIsoDate(value)) {
      setFocusedDate(value);
      setVisibleMonth(startOfMonth(value));
    }
  }, [value]);

  useEffect(() => {
    if (!shouldFocus.current) {
      return;
    }

    shouldFocus.current = false;
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${focusedDate}"]`)?.focus();
  }, [focusedDate, visibleMonth]);

  const weeks = useMemo(() => monthGrid(visibleMonth, weekStartsOn), [visibleMonth, weekStartsOn]);
  const shortNames = useMemo(() => weekdayNames(locale, weekStartsOn, 'short'), [locale, weekStartsOn]);
  const longNames = useMemo(() => weekdayNames(locale, weekStartsOn, 'long'), [locale, weekStartsOn]);

  const isDisabled = (date: IsoDate) => !isWithinRange(date, min, max) || Boolean(isDateDisabled?.(date));

  const moveFocus = (next: IsoDate) => {
    const target = clampIsoDate(next, min, max);
    shouldFocus.current = true;
    setFocusedDate(target);

    if (!isSameMonth(target, visibleMonth)) {
      setVisibleMonth(startOfMonth(target));
    }
  };

  const showMonth = (offset: number) => {
    const nextMonth = addMonths(visibleMonth, offset);
    setVisibleMonth(nextMonth);
    setFocusedDate(clampIsoDate(addMonths(focusedDate, offset), min, max));
  };

  const select = (date: IsoDate) => {
    if (isDisabled(date)) {
      return;
    }

    setFocusedDate(date);
    onChange?.(date);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    const keyMoves: Record<string, () => IsoDate> = {
      ArrowLeft: () => addDays(focusedDate, -1),
      ArrowRight: () => addDays(focusedDate, 1),
      ArrowUp: () => addDays(focusedDate, -7),
      ArrowDown: () => addDays(focusedDate, 7),
      Home: () => startOfWeek(focusedDate, weekStartsOn),
      End: () => endOfWeek(focusedDate, weekStartsOn),
      PageUp: () => (event.shiftKey ? addYears(focusedDate, -1) : addMonths(focusedDate, -1)),
      PageDown: () => (event.shiftKey ? addYears(focusedDate, 1) : addMonths(focusedDate, 1)),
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
          disabled={Boolean(min && addMonths(visibleMonth, -1).slice(0, 7) < min.slice(0, 7))}
        />
        <CalendarMonthLabel id={labelId} aria-live="polite">
          {monthLabel}
        </CalendarMonthLabel>
        <IconButton
          label={nextMonthLabel}
          icon={<ChevronRight aria-hidden />}
          size={ControlSize.Small}
          onClick={() => showMonth(1)}
          disabled={Boolean(max && addMonths(visibleMonth, 1).slice(0, 7) > max.slice(0, 7))}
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
            <tr key={week[0]}>
              {week.map((date) => {
                const selected = date === value;
                const disabled = isDisabled(date);

                return (
                  <CalendarCell key={date} role="gridcell" aria-selected={selected}>
                    <CalendarDay
                      type="button"
                      data-date={date}
                      data-today={date === today}
                      data-selected={selected}
                      data-outside={!isSameMonth(date, visibleMonth)}
                      data-weekend={isWeekend(date)}
                      aria-disabled={disabled || undefined}
                      aria-current={date === today ? 'date' : undefined}
                      aria-label={formatIsoDate(date, locale, {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                      tabIndex={date === tabStop ? 0 : -1}
                      onFocus={() => setFocusedDate(date)}
                      onClick={() => select(date)}
                    >
                      {Number(date.slice(8))}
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
