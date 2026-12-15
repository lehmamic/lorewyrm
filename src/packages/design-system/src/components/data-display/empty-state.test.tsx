import { render, screen } from '@testing-library/react';
import { Inbox } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Button } from '../core/button';
import { EmptyState } from './empty-state';

describe('EmptyState', () => {
  it('renders title, description and action', async () => {
    const { container } = render(
      <EmptyState
        icon={<Inbox />}
        title="No Sessions Yet"
        description="Plan the first session to get started."
        action={<Button>Plan Session</Button>}
      />,
    );

    expect(screen.getByText('No Sessions Yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Plan Session' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('renders only the title when nothing else is given', () => {
    const { container } = render(<EmptyState title="Nothing here" />);

    expect(container.firstChild?.childNodes).toHaveLength(1);
  });
});
