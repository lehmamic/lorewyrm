import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Tone } from '../core/tone';
import { ActivityPill } from './activity-pill';
import { ActivityPillPlacement } from './activity-pill-placement';

describe('ActivityPill', () => {
  it('announces the activity in a status that is there before it starts', async () => {
    const { container, rerender } = render(<ActivityPill label={null} hint="Click to stop" />);
    const status = screen.getByRole('status');
    expect(status).toBeEmptyDOMElement();

    rerender(<ActivityPill label="Agent: Open stat block" hint="Click to stop" />);

    expect(screen.getByRole('status')).toBe(status);
    expect(status).toHaveTextContent('Agent: Open stat block');
    expect(status).toHaveTextContent('Click to stop');
    await expectNoAxeViolations(container);
  });

  it('shows a state at the bottom', async () => {
    const { container } = render(
      <ActivityPill label="Offline" tone={Tone.Warning} placement={ActivityPillPlacement.Bottom} />,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Offline');
    await expectNoAxeViolations(container);
  });
});
