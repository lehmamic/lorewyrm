import { LocalDate, LocalDateTime } from '@js-joda/core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { fakeNow } from '../../test/clock';
import { Calendar, type CalendarProps } from './calendar';

function ControlledCalendar(props: Partial<CalendarProps>) {
  const [value, setValue] = useState(props.value);

  return (
    <Calendar
      previousMonthLabel="Previous Month"
      nextMonthLabel="Next Month"
      locale="en-US"
      {...props}
      value={value}
      onChange={(next) => {
        setValue(next);
        props.onChange?.(next);
      }}
    />
  );
}

describe('Calendar', () => {
  beforeEach(() => {
    fakeNow(LocalDateTime.of(2027, 1, 13, 10, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders a labelled grid for the month of the value', () => {
    render(<ControlledCalendar value={LocalDate.parse('2027-01-16')} />);

    expect(screen.getByRole('grid', { name: 'January 2027' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Saturday, January 16, 2027' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('columnheader', { name: 'Monday' })).toBeInTheDocument();
  });

  it('selects a day on click', async () => {
    const onChange = vi.fn();
    render(<ControlledCalendar onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: 'Wednesday, January 20, 2027' }));

    expect(onChange).toHaveBeenCalledWith(LocalDate.parse('2027-01-20'));
    expect(screen.getByRole('button', { name: 'Wednesday, January 20, 2027' }).closest('td')).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('moves focus with the keyboard and selects with Enter', async () => {
    const onChange = vi.fn();
    render(<ControlledCalendar value={LocalDate.parse('2027-01-16')} onChange={onChange} autoFocus />);

    expect(screen.getByRole('button', { name: 'Saturday, January 16, 2027' })).toHaveFocus();

    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', { name: 'Sunday, January 17, 2027' })).toHaveFocus();

    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('button', { name: 'Sunday, January 24, 2027' })).toHaveFocus();

    await userEvent.keyboard('{Home}');
    expect(screen.getByRole('button', { name: 'Monday, January 18, 2027' })).toHaveFocus();

    await userEvent.keyboard('{End}');
    expect(screen.getByRole('button', { name: 'Sunday, January 24, 2027' })).toHaveFocus();

    await userEvent.keyboard('{PageDown}');
    expect(screen.getByRole('grid', { name: 'February 2027' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Wednesday, February 24, 2027' })).toHaveFocus();

    await userEvent.keyboard('{Shift>}{PageUp}{/Shift}');
    expect(screen.getByRole('grid', { name: 'February 2026' })).toBeInTheDocument();

    await userEvent.keyboard('{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(LocalDate.parse('2026-02-24'));
  });

  it('crosses into the next month with the arrow keys', async () => {
    render(<ControlledCalendar value={LocalDate.parse('2027-01-31')} autoFocus />);

    await userEvent.keyboard('{ArrowRight}');

    expect(screen.getByRole('grid', { name: 'February 2027' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Monday, February 1, 2027' })).toHaveFocus();
  });

  it('navigates months with the header buttons', async () => {
    render(<ControlledCalendar value={LocalDate.parse('2027-01-16')} />);

    await userEvent.click(screen.getByRole('button', { name: 'Next Month' }));
    expect(screen.getByRole('grid', { name: 'February 2027' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Previous Month' }));
    await userEvent.click(screen.getByRole('button', { name: 'Previous Month' }));
    expect(screen.getByRole('grid', { name: 'December 2026' })).toBeInTheDocument();
  });

  it('respects min, max and disabled dates', async () => {
    const onChange = vi.fn();
    render(
      <ControlledCalendar
        value={LocalDate.parse('2027-01-15')}
        min={LocalDate.parse('2027-01-10')}
        max={LocalDate.parse('2027-01-20')}
        isDateDisabled={(date) => date.equals(LocalDate.of(2027, 1, 18))}
        onChange={onChange}
        autoFocus
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Saturday, January 9, 2027' }));
    await userEvent.click(screen.getByRole('button', { name: 'Monday, January 18, 2027' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Monday, January 18, 2027' })).toHaveAttribute('aria-disabled', 'true');

    expect(screen.getByRole('button', { name: 'Next Month' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Previous Month' })).toBeDisabled();

    screen.getByRole('button', { name: 'Friday, January 15, 2027' }).focus();
    await userEvent.keyboard('{PageDown}');
    expect(screen.getByRole('button', { name: 'Wednesday, January 20, 2027' })).toHaveFocus();
  });

  it('starts the week on the configured weekday', () => {
    render(<ControlledCalendar value={LocalDate.parse('2027-01-16')} weekStartsOn={0} />);

    expect(screen.getAllByRole('columnheader')[0]).toHaveAccessibleName('Sunday');
  });

  it('keeps a new but equal value selected', () => {
    const { rerender } = render(
      <Calendar
        value={LocalDate.parse('2027-01-16')}
        previousMonthLabel="Previous Month"
        nextMonthLabel="Next Month"
        locale="en-US"
      />,
    );

    rerender(
      <Calendar
        value={LocalDate.of(2027, 1, 16)}
        previousMonthLabel="Previous Month"
        nextMonthLabel="Next Month"
        locale="en-US"
      />,
    );

    expect(screen.getByRole('button', { name: 'Saturday, January 16, 2027' }).closest('td')).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('labels the days in German', () => {
    render(<ControlledCalendar value={LocalDate.parse('2027-01-16')} locale="de-CH" />);

    expect(screen.getByRole('grid', { name: 'Januar 2027' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Samstag, 16. Januar 2027' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Montag' })).toHaveTextContent('Mo');
  });

  it('marks today', () => {
    render(<ControlledCalendar />);

    expect(screen.getByRole('button', { name: 'Wednesday, January 13, 2027' })).toHaveAttribute('aria-current', 'date');
  });

  it('has no axe violations', async () => {
    const { container } = render(<ControlledCalendar value={LocalDate.parse('2027-01-16')} />);

    await expectNoAxeViolations(container);
  });
});
