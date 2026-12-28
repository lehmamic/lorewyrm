import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { StepState } from './step-state';
import { Stepper, type StepperStep } from './stepper';

const steps: StepperStep[] = [
  { id: 'system', label: 'System', state: StepState.Done, stateLabel: 'completed' },
  { id: 'world', label: 'World', state: StepState.Current },
  { id: 'party', label: 'Party', state: StepState.Upcoming },
];

describe('Stepper', () => {
  it('marks the current step', () => {
    render(<Stepper label="Create campaign" steps={steps} />);

    const items = screen.getAllByRole('listitem');
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(items[0]).not.toHaveAttribute('aria-current');
  });

  it('only lets done steps be clicked', async () => {
    const onStepClick = vi.fn();
    render(<Stepper label="Create campaign" steps={steps} onStepClick={onStepClick} />);

    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(1);

    await userEvent.click(screen.getByRole('button', { name: /System/ }));

    expect(onStepClick).toHaveBeenCalledWith('system');
  });

  it('lets a step with open points be clicked and names its state', async () => {
    const onStepClick = vi.fn();
    const incomplete = { id: 'system', label: 'System', state: StepState.Incomplete, stateLabel: 'open points' };
    const { container } = render(
      <Stepper label="Create campaign" steps={[incomplete, ...steps.slice(1)]} onStepClick={onStepClick} />,
    );

    await userEvent.click(screen.getByRole('button', { name: /System.*open points/ }));

    expect(onStepClick).toHaveBeenCalledWith('system');
    await expectNoAxeViolations(container);
  });

  it('lets every other step be clicked when the reader may jump', async () => {
    const onStepClick = vi.fn();
    render(<Stepper label="Create campaign" steps={steps} onStepClick={onStepClick} canJump />);

    expect(screen.getAllByRole('button')).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: /Party/ }));

    expect(onStepClick).toHaveBeenCalledWith('party');
  });

  it('shows the number of open points and names it by the state', async () => {
    const counted = { id: 'party', label: 'Party', state: StepState.Upcoming, count: 3, stateLabel: '3 open' };
    const { container } = render(
      <Stepper label="Create campaign" steps={[...steps.slice(0, 2), counted]} onStepClick={() => {}} canJump />,
    );

    expect(screen.getByRole('button', { name: /^3?\s*Party\s*3 open$/ })).toHaveTextContent('3');
    await expectNoAxeViolations(container);
  });

  it('has no buttons without onStepClick', () => {
    render(<Stepper label="Create campaign" steps={steps} />);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = render(<Stepper label="Create campaign" steps={steps} onStepClick={() => {}} />);

    await expectNoAxeViolations(container);
  });
});
