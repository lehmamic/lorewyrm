import { LocalDate, LocalDateTime, LocalTime } from '@js-joda/core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { fakeNow } from '../../test/clock';
import { DateTimePicker, type DateTimePickerProps } from './date-time-picker';

function ControlledDateTimePicker(props: Partial<DateTimePickerProps>) {
  const [value, setValue] = useState(props.value ?? null);

  return (
    <DateTimePicker
      placeholder="Pick a Date…"
      previousMonthLabel="Previous Month"
      nextMonthLabel="Next Month"
      timeInputLabel="Time (hh:mm)"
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

describe('DateTimePicker', () => {
  beforeEach(() => {
    fakeNow(LocalDateTime.of(2027, 1, 13, 10, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('combines the picked day with the default time', async () => {
    const onChange = vi.fn();
    render(<ControlledDateTimePicker onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: 'Pick a Date…' }));
    await userEvent.click(screen.getByRole('button', { name: 'Saturday, January 16, 2027' }));

    expect(onChange).toHaveBeenLastCalledWith(LocalDateTime.parse('2027-01-16T19:00'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('changes the time of a set value with a preset and typing', async () => {
    const onChange = vi.fn();
    render(
      <ControlledDateTimePicker
        value={LocalDateTime.parse('2027-01-16T19:00')}
        presets={[LocalTime.of(14, 0), LocalTime.of(18, 0)]}
        presetsLabel="Common Times"
        onChange={onChange}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: /Jan 16, 2027/ }));
    await userEvent.click(screen.getByRole('button', { name: '02:00 PM' }));
    expect(onChange).toHaveBeenLastCalledWith(LocalDateTime.parse('2027-01-16T14:00'));

    const input = screen.getByRole('textbox', { name: 'Time (hh:mm)' });
    await userEvent.clear(input);
    await userEvent.type(input, '2015');
    expect(onChange).toHaveBeenLastCalledWith(LocalDateTime.parse('2027-01-16T20:15'));
  });

  it('keeps a typed time for the next picked day', async () => {
    const onChange = vi.fn();
    render(<ControlledDateTimePicker onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: 'Pick a Date…' }));
    const input = screen.getByRole('textbox', { name: 'Time (hh:mm)' });
    await userEvent.clear(input);
    await userEvent.type(input, '1830');
    expect(onChange).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Thursday, January 14, 2027' }));
    expect(onChange).toHaveBeenLastCalledWith(LocalDateTime.parse('2027-01-14T18:30'));
  });

  it('renders only the footer buttons that have labels', async () => {
    render(<ControlledDateTimePicker value={LocalDateTime.parse('2027-01-16T19:00')} doneLabel="Done" />);

    await userEvent.click(screen.getByRole('button', { name: /Jan 16, 2027/ }));

    expect(screen.getByRole('button', { name: 'Done' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Today' })).not.toBeInTheDocument();
  });

  it('disables today when today is outside the allowed range', async () => {
    render(<ControlledDateTimePicker todayLabel="Today" max={LocalDate.parse('2027-01-10')} />);

    await userEvent.click(screen.getByRole('button', { name: 'Pick a Date…' }));

    expect(screen.getByRole('button', { name: 'Today' })).toBeDisabled();
  });

  it('picks today, clears and closes with the footer', async () => {
    const onChange = vi.fn();
    render(<ControlledDateTimePicker todayLabel="Today" clearLabel="Clear" doneLabel="Done" onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: 'Pick a Date…' }));
    await userEvent.click(screen.getByRole('button', { name: 'Today' }));
    expect(onChange).toHaveBeenLastCalledWith(LocalDateTime.parse('2027-01-13T19:00'));

    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Jan 13, 2027/ }));
    await userEvent.click(screen.getAllByRole('button', { name: 'Clear' }).at(-1)!);
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('submits the value with seconds through a hidden input', () => {
    const { container } = render(
      <ControlledDateTimePicker value={LocalDateTime.of(2027, 1, 16, 19, 0)} name="sessionStart" />,
    );

    expect(container.querySelector('input[name="sessionStart"]')).toHaveValue('2027-01-16T19:00:00');
  });

  it('formats the value in German', () => {
    render(<ControlledDateTimePicker value={LocalDateTime.of(2027, 1, 16, 19, 0)} locale="de-CH" />);

    expect(screen.getByRole('button', { name: 'Sa., 16. Jan. 2027, 19:00' })).toBeInTheDocument();
  });

  it('has no axe violations when open', async () => {
    render(
      <ControlledDateTimePicker
        value={LocalDateTime.parse('2027-01-16T19:00')}
        presets={[LocalTime.of(14, 0), LocalTime.of(18, 0)]}
        presetsLabel="Common Times"
        todayLabel="Today"
        clearLabel="Clear"
        doneLabel="Done"
        aria-label="Session Start"
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: /Session Start/ }));

    await expectNoAxeViolations(document.body);
  });
});
