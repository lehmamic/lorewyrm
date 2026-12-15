import { LocalDate, LocalDateTime } from '@js-joda/core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { fakeNow } from '../../test/clock';
import { Field } from '../forms/field';
import { DatePicker, type DatePickerProps } from './date-picker';

function ControlledDatePicker(props: Partial<DatePickerProps>) {
  const [value, setValue] = useState(props.value ?? null);

  return (
    <DatePicker
      placeholder="Pick a Date…"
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

describe('DatePicker', () => {
  beforeEach(() => {
    fakeNow(LocalDateTime.of(2027, 1, 13, 10, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the placeholder when empty', () => {
    render(<ControlledDatePicker />);

    expect(screen.getByRole('button', { name: 'Pick a Date…' })).toHaveAttribute('data-empty', 'true');
  });

  it('opens a calendar, focuses the current day and picks a date', async () => {
    const onChange = vi.fn();
    render(<ControlledDatePicker onChange={onChange} aria-label="Session Date" />);

    await userEvent.click(screen.getByRole('button', { name: 'Session Date: Pick a Date…' }));

    expect(screen.getByRole('dialog', { name: 'Session Date' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Wednesday, January 13, 2027' })).toHaveFocus();

    await userEvent.keyboard('{ArrowRight}{ArrowRight}{Enter}');

    expect(onChange).toHaveBeenCalledWith(LocalDate.parse('2027-01-15'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Session Date: Fri, Jan 15, 2027' })).toHaveFocus();
  });

  it('formats the value in the given locale', () => {
    render(<ControlledDatePicker value={LocalDate.parse('2027-01-16')} locale="de-CH" />);

    expect(screen.getByRole('button', { name: 'Sa., 16. Jan. 2027' })).toBeInTheDocument();
  });

  it('formats the value with a custom format', () => {
    render(<ControlledDatePicker value={LocalDate.parse('2027-01-16')} format={(value) => value.toString()} />);

    expect(screen.getByRole('button', { name: '2027-01-16' })).toBeInTheDocument();
  });

  it('clears the value with the clear button', async () => {
    const onChange = vi.fn();
    render(<ControlledDatePicker value={LocalDate.parse('2027-01-16')} clearLabel="Clear Date" onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: 'Clear Date' }));

    expect(onChange).toHaveBeenCalledWith(null);
    expect(screen.queryByRole('button', { name: 'Clear Date' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pick a Date…' })).toHaveFocus();
  });

  it('renders no clear button without a label', () => {
    render(<ControlledDatePicker value={LocalDate.parse('2027-01-16')} />);

    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('submits the value through a hidden input', () => {
    const { container } = render(<ControlledDatePicker value={LocalDate.parse('2027-01-16')} name="sessionDate" />);

    expect(container.querySelector('input[name="sessionDate"]')).toHaveValue('2027-01-16');
  });

  it('has no axe violations', async () => {
    const { container } = render(
      <ControlledDatePicker value={LocalDate.parse('2027-01-16')} clearLabel="Clear Date" aria-label="Session Date" />,
    );

    await expectNoAxeViolations(container);
  });

  it('has no axe violations when open', async () => {
    render(<ControlledDatePicker value={LocalDate.parse('2027-01-16')} aria-label="Session Date" />);

    await userEvent.click(screen.getByRole('button', { name: /Session Date/ }));

    await expectNoAxeViolations(document.body);
  });

  it('takes label, description and error from a Field', () => {
    render(
      <Field label="Session Date" description="Players get a reminder." error="Pick a date.">
        <ControlledDatePicker />
      </Field>,
    );

    const trigger = screen.getByRole('button', { name: 'Session Date Pick a Date…' });

    expect(trigger).toHaveAttribute('aria-invalid', 'true');
    expect(trigger).toHaveAccessibleDescription('Players get a reminder. Pick a date.');
  });
});
