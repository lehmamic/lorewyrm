import { LocalTime } from '@js-joda/core';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { TimePicker, type TimePickerProps } from './time-picker';

function ControlledTimePicker(props: Partial<TimePickerProps>) {
  const [value, setValue] = useState(props.value ?? null);

  return (
    <TimePicker
      placeholder="Pick a Time…"
      hoursLabel="Hours"
      minutesLabel="Minutes"
      timeInputLabel="Time (hh:mm)"
      locale="de-CH"
      {...props}
      value={value}
      onChange={(next) => {
        setValue(next);
        props.onChange?.(next);
      }}
    />
  );
}

describe('TimePicker', () => {
  it('shows the formatted value', () => {
    render(<ControlledTimePicker value={LocalTime.parse('19:30')} />);

    expect(screen.getByRole('button', { name: '19:30' })).toBeInTheDocument();
  });

  it('shows 12-hour times for an en-US locale', () => {
    render(<ControlledTimePicker value={LocalTime.parse('19:30')} locale="en-US" />);

    expect(screen.getByRole('button', { name: '07:30 PM' })).toBeInTheDocument();
  });

  it('picks hour and minute from the columns', async () => {
    const onChange = vi.fn();
    render(<ControlledTimePicker onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: 'Pick a Time…' }));
    await userEvent.click(within(screen.getByRole('listbox', { name: 'Hours' })).getByRole('option', { name: '20' }));
    expect(onChange).toHaveBeenLastCalledWith(LocalTime.parse('20:00'));

    await userEvent.click(within(screen.getByRole('listbox', { name: 'Minutes' })).getByRole('option', { name: '45' }));
    expect(onChange).toHaveBeenLastCalledWith(LocalTime.parse('20:45'));
    expect(screen.getByRole('option', { name: '45' })).toHaveAttribute('aria-selected', 'true');
  });

  it('moves through a column with the keyboard', async () => {
    const onChange = vi.fn();
    render(<ControlledTimePicker value={LocalTime.parse('19:30')} onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: '19:30' }));
    const hours = screen.getByRole('listbox', { name: 'Hours' });
    hours.focus();

    await userEvent.keyboard('{ArrowDown}');
    expect(onChange).toHaveBeenLastCalledWith(LocalTime.parse('20:30'));

    await userEvent.keyboard('{End}');
    expect(onChange).toHaveBeenLastCalledWith(LocalTime.parse('23:30'));

    await userEvent.keyboard('{Home}');
    expect(onChange).toHaveBeenLastCalledWith(LocalTime.parse('00:30'));
  });

  it('uses the minute step', async () => {
    render(<ControlledTimePicker minuteStep={15} />);

    await userEvent.click(screen.getByRole('button', { name: 'Pick a Time…' }));

    expect(screen.getByRole('listbox', { name: 'Minutes' }).querySelectorAll('[role="option"]')).toHaveLength(4);
  });

  it('accepts typed times like 1930', async () => {
    const onChange = vi.fn();
    render(<ControlledTimePicker onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: 'Pick a Time…' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Time (hh:mm)' }), '1930');

    expect(onChange).toHaveBeenLastCalledWith(LocalTime.parse('19:30'));
    expect(screen.getByRole('textbox', { name: 'Time (hh:mm)' })).toHaveValue('19:30');
  });

  it('completes a typed hour on Enter', async () => {
    const onChange = vi.fn();
    render(<ControlledTimePicker onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: 'Pick a Time…' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Time (hh:mm)' }), '18{Enter}');

    expect(onChange).toHaveBeenLastCalledWith(LocalTime.parse('18:00'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('selects a preset', async () => {
    const onChange = vi.fn();
    render(
      <ControlledTimePicker
        presets={[LocalTime.of(18, 0), LocalTime.of(19, 30)]}
        presetsLabel="Common Times"
        onChange={onChange}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Pick a Time…' }));
    await userEvent.click(screen.getByRole('button', { name: '19:30' }));

    expect(onChange).toHaveBeenLastCalledWith(LocalTime.parse('19:30'));
    expect(screen.getByRole('button', { name: '19:30', pressed: true })).toBeInTheDocument();
  });

  it('clears the value', async () => {
    const onChange = vi.fn();
    render(<ControlledTimePicker value={LocalTime.parse('19:30')} clearLabel="Clear Time" onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: 'Clear Time' }));

    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('submits the value with seconds through a hidden input', () => {
    const { container } = render(<ControlledTimePicker value={LocalTime.of(19, 30)} name="startTime" />);

    expect(container.querySelector('input[name="startTime"]')).toHaveValue('19:30:00');
  });

  it('has no axe violations when open', async () => {
    render(
      <ControlledTimePicker
        value={LocalTime.parse('19:30')}
        presets={[LocalTime.of(18, 0), LocalTime.of(19, 30)]}
        presetsLabel="Common Times"
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: '19:30' }));

    await expectNoAxeViolations(document.body);
  });
});
