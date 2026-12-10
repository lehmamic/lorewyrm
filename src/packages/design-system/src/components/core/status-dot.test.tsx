import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { StatusDot } from './status-dot';
import { Tone } from './tone';

describe('StatusDot', () => {
  it('announces its label', async () => {
    const { container } = render(<StatusDot tone={Tone.Success} pulse label="Online" />);

    expect(screen.getByText('Online')).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('is decorative without a label', () => {
    const { container } = render(<StatusDot tone={Tone.Warning} />);

    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
  });
});
