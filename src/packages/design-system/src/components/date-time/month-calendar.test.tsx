import { LocalDate, LocalDateTime } from '@js-joda/core';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Calendar } from 'lucide-react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { fakeNow } from '../../test/clock';
import { MonthCalendar, type MonthCalendarDayAction, MonthCalendarEntry } from './month-calendar';

function Sheet({ start = '2027-01-01', onSelect }: { start?: string; onSelect?: MonthCalendarDayAction['onSelect'] }) {
  const [month, setMonth] = useState(LocalDate.parse(start));

  return (
    <MonthCalendar
      month={month}
      onMonthChange={setMonth}
      previousMonthLabel="Previous month"
      nextMonthLabel="Next month"
      todayLabel="Today"
      locale="en-US"
      renderDay={(date) =>
        date.equals(LocalDate.of(2027, 1, 15)) ? (
          <MonthCalendarEntry asChild icon={<Calendar aria-hidden />} time="07:00 PM">
            <a href="#heist">The heist</a>
          </MonthCalendarEntry>
        ) : null
      }
      dayAction={
        onSelect && {
          label: (date) => `Add on ${date.toString()}`,
          isAvailable: (date) => !date.isBefore(LocalDate.of(2027, 1, 13)) && date.dayOfMonth() !== 15,
          onSelect,
        }
      }
    />
  );
}

const day = (iso: string) => screen.getByRole('button', { name: `Add on ${iso}` });

describe('MonthCalendar', () => {
  beforeEach(() => {
    fakeNow(LocalDateTime.of(2027, 1, 13, 10, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the month as a table with the content of its days', () => {
    render(<Sheet />);

    const table = screen.getByRole('table', { name: 'January 2027' });
    expect(within(table).getByRole('columnheader', { name: 'Monday' })).toBeInTheDocument();
    expect(within(table).getByRole('link', { name: '07:00 PM The heist' })).toHaveAttribute('href', '#heist');
    expect(table.querySelector('[aria-current="date"]')).toHaveTextContent('13');
    expect(screen.queryByRole('button', { name: /^Add on/ })).not.toBeInTheDocument();
  });

  it('changes the month and returns to the current one', async () => {
    render(<Sheet />);

    await userEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByRole('table', { name: 'February 2027' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    await userEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByRole('table', { name: 'December 2026' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Today' }));
    expect(screen.getByRole('table', { name: 'January 2027' })).toBeInTheDocument();
  });

  it('offers only available days of the shown month, with one tab stop', async () => {
    const onSelect = vi.fn();
    render(<Sheet onSelect={onSelect} />);

    expect(screen.queryByRole('button', { name: 'Add on 2027-01-12' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add on 2027-01-15' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add on 2027-02-01' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Add on/ }).filter((button) => button.tabIndex === 0)).toEqual([
      day('2027-01-13'),
    ]);

    await userEvent.click(day('2027-01-20'));

    expect(onSelect).toHaveBeenCalledWith(LocalDate.parse('2027-01-20'), day('2027-01-20'));
  });

  it('moves between available days with the keyboard', async () => {
    const onSelect = vi.fn();
    render(<Sheet onSelect={onSelect} />);
    day('2027-01-14').focus();

    await userEvent.keyboard('{ArrowRight}');
    expect(day('2027-01-16')).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(day('2027-01-14')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(day('2027-01-21')).toHaveFocus();
    await userEvent.keyboard('{Home}');
    expect(day('2027-01-18')).toHaveFocus();
    await userEvent.keyboard('{End}');
    expect(day('2027-01-24')).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    expect(day('2027-01-17')).toHaveFocus();
    expect(day('2027-01-17')).toHaveAttribute('tabindex', '0');
    await userEvent.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledWith(LocalDate.parse('2027-01-17'), day('2027-01-17'));
  });

  it('keeps the focus on a day when the month changes by keyboard', async () => {
    render(<Sheet onSelect={vi.fn()} />);
    day('2027-01-20').focus();

    await userEvent.keyboard('{PageDown}');
    expect(screen.getByRole('table', { name: 'February 2027' })).toBeInTheDocument();
    expect(day('2027-02-20')).toHaveFocus();

    await userEvent.keyboard('{PageUp}{PageUp}');
    expect(screen.getByRole('table', { name: 'December 2026' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous month' })).toHaveFocus();
  });

  it('has no axe violations', async () => {
    const { container } = render(<Sheet onSelect={vi.fn()} />);

    await expectNoAxeViolations(container);
  });
});
