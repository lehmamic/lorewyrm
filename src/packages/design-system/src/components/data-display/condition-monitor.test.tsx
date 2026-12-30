import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { ConditionMonitor } from './condition-monitor';

function boxes(container: HTMLElement) {
  return {
    filled: container.querySelectorAll('[data-filled]').length,
    marks: container.querySelectorAll('svg').length,
  };
}

describe('ConditionMonitor', () => {
  it('is one group with the value as its name and marks every filled box', async () => {
    const { container } = render(<ConditionMonitor label="Physical" value={3} max={10} valueLabel="3 of 10" />);

    expect(screen.getByRole('group', { name: 'Physical: 3 of 10' })).toBeInTheDocument();
    expect(boxes(container)).toEqual({ filled: 3, marks: 3 });
    expect(container.querySelectorAll('button, [tabindex]')).toHaveLength(0);
    await expectNoAxeViolations(container);
  });

  it('keeps a link in its label reachable', async () => {
    const { container } = render(
      <ConditionMonitor
        label="Physical"
        shownLabel={<a href="#rule">Physical</a>}
        value={3}
        max={10}
        valueLabel="3 of 10"
      />,
    );

    expect(screen.getByRole('link', { name: 'Physical' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Physical: 3 of 10' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('shows only the label without boxes', () => {
    const { container } = render(<ConditionMonitor label="Stun" value={0} max={0} valueLabel="0 of 0" />);

    expect(screen.getByText('0 of 0')).toBeInTheDocument();
    expect(boxes(container)).toEqual({ filled: 0, marks: 0 });
  });

  it('fills at most every box', () => {
    const { container } = render(<ConditionMonitor label="Stun" value={9} max={4} valueLabel="9 of 4" />);

    expect(boxes(container)).toEqual({ filled: 4, marks: 4 });
  });
});
