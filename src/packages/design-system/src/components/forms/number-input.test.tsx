import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { NumberInput } from './number-input';

function renderNumberInput(props: Partial<Parameters<typeof NumberInput>[0]> = {}) {
  return render(<NumberInput aria-label="Hit points" decrementLabel="Decrease" incrementLabel="Increase" {...props} />);
}

describe('NumberInput', () => {
  it('steps with the buttons and clamps at max', async () => {
    const onValueChange = vi.fn();
    renderNumberInput({ defaultValue: 9, max: 10, onValueChange });

    await userEvent.click(screen.getByRole('button', { name: 'Increase' }));

    expect(screen.getByRole('spinbutton', { name: 'Hit points' })).toHaveValue('10');
    expect(screen.getByRole('button', { name: 'Increase' })).toBeDisabled();
    expect(onValueChange).toHaveBeenCalledWith(10);
  });

  it('keeps a focusable step at its limit reachable, says why and does not step', async () => {
    const onValueChange = vi.fn();
    render(
      <>
        <NumberInput
          aria-label="Ropes"
          decrementLabel="Fewer"
          incrementLabel="More"
          value={2}
          max={2}
          focusableSteps
          incrementDescribedBy="why"
          onValueChange={onValueChange}
        />
        <span id="why">No money left</span>
      </>,
    );
    const more = screen.getByRole('button', { name: 'More' });

    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');

    expect(more).toHaveFocus();
    expect(more).toBeEnabled();
    expect(more).toHaveAttribute('aria-disabled', 'true');
    expect(more).toHaveAccessibleDescription('No money left');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('steps with the arrow keys and clamps at min', async () => {
    renderNumberInput({ defaultValue: 1, min: 0 });

    const input = screen.getByRole('spinbutton', { name: 'Hit points' });
    await userEvent.click(input);
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');

    expect(input).toHaveValue('0');
  });

  it('clamps typed values on blur', async () => {
    const onValueChange = vi.fn();
    renderNumberInput({ min: 0, max: 20, onValueChange });

    const input = screen.getByRole('spinbutton', { name: 'Hit points' });
    await userEvent.type(input, '35');
    await userEvent.tab();

    expect(input).toHaveValue('20');
    expect(onValueChange).toHaveBeenLastCalledWith(20);
  });

  it('commits typed values on enter', async () => {
    const onValueChange = vi.fn();
    renderNumberInput({ onValueChange });

    await userEvent.type(screen.getByRole('spinbutton', { name: 'Hit points' }), '7{Enter}');

    expect(onValueChange).toHaveBeenCalledWith(7);
  });

  it('commits each keystroke when it commits while typing', async () => {
    const onValueChange = vi.fn();
    renderNumberInput({ commitsWhileTyping: true, onValueChange });

    await userEvent.type(screen.getByRole('spinbutton', { name: 'Hit points' }), '12');

    expect(onValueChange.mock.calls).toEqual([[1], [12]]);
  });

  it('has no axe violations', async () => {
    const { container } = renderNumberInput({ defaultValue: 5 });

    await expectNoAxeViolations(container);
  });
});

describe('NumberInput editing', () => {
  it('steps from a typed value that is not committed yet', async () => {
    const onValueChange = vi.fn();
    renderNumberInput({ defaultValue: 5, onValueChange });

    const input = screen.getByRole('spinbutton', { name: 'Hit points' });
    await userEvent.clear(input);
    await userEvent.type(input, '20{ArrowUp}');

    expect(onValueChange).toHaveBeenLastCalledWith(21);
    expect(input).toHaveValue('21');
  });

  it('rounds decimal steps to the precision of the step', async () => {
    const onValueChange = vi.fn();
    renderNumberInput({ defaultValue: 0.1, step: 0.1, onValueChange, locale: 'en-US' });

    await userEvent.click(screen.getByRole('button', { name: 'Increase' }));
    await userEvent.click(screen.getByRole('button', { name: 'Increase' }));

    expect(onValueChange).toHaveBeenLastCalledWith(0.3);
  });

  it('formats and parses with the locale', async () => {
    const onValueChange = vi.fn();
    renderNumberInput({ defaultValue: 1.5, step: 0.5, onValueChange, locale: 'de-CH' });

    const input = screen.getByRole('spinbutton', { name: 'Hit points' });
    expect(input).toHaveValue('1.5');

    renderNumberInput({ defaultValue: 1.5, step: 0.5, onValueChange, locale: 'de-DE', 'aria-label': 'Speed' });
    const german = screen.getByRole('spinbutton', { name: 'Speed' });
    expect(german).toHaveValue('1,5');

    await userEvent.clear(german);
    await userEvent.type(german, '2,5{Enter}');

    expect(onValueChange).toHaveBeenLastCalledWith(2.5);
  });
});
