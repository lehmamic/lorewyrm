import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Button } from '../core/button';
import { Tone } from '../core/tone';
import { Alert } from './alert';

describe('Alert', () => {
  it('uses role status for informational tones', () => {
    render(<Alert tone={Tone.Success} title="Saved" description="All changes are stored." />);

    expect(screen.getByRole('status')).toHaveTextContent('Saved');
  });

  it('uses role alert for danger and warning', () => {
    render(<Alert tone={Tone.Danger} title="Could not save" />);

    expect(screen.getByRole('alert')).toHaveTextContent('Could not save');
  });

  it('allows overriding the role', () => {
    render(<Alert tone={Tone.Warning} role="note" title="Secret" />);

    expect(screen.getByRole('note')).toBeInTheDocument();
  });

  it('renders the action', () => {
    render(<Alert title="Offline" action={<Button>Retry</Button>} />);

    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = render(
      <>
        <Alert tone={Tone.Info} title="Info" description="Details" />
        <Alert tone={Tone.Warning} title="Warning" icon={false} />
      </>,
    );

    await expectNoAxeViolations(container);
  });
});
