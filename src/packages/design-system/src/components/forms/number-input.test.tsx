import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe';
import { NumberInput } from './number-input';

function renderNumberInput(props: Partial<Parameters<typeof NumberInput>[0]> = {}) {
  return render(
    <NumberInput aria-label="Hit points" decrementLabel="Decrease" incrementLabel="Increase" {...props} />,
  );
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

  it('has no axe violations', async () => {
    const { container } = renderNumberInput({ defaultValue: 5 });

    await expectNoAxeViolations(container);
  });
});
