import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Checklist } from './checklist';
import { ChecklistItemState } from './checklist-item-state';

const items = [
  { id: 'pitch', title: 'Add a pitch', state: ChecklistItemState.Done, stateLabel: 'done' },
  {
    id: 'cover',
    title: 'Add a cover',
    state: ChecklistItemState.Open,
    stateLabel: 'open',
    action: <a href="/settings">Open settings</a>,
  },
  {
    id: 'invite',
    title: 'Invite players',
    state: ChecklistItemState.Planned,
    stateLabel: 'coming soon',
    description: 'Arrives with invitations',
  },
];

describe('Checklist', () => {
  it('names the state of every item for screen readers', () => {
    render(<Checklist aria-label="Next steps" items={items} />);

    const list = screen.getByRole('list', { name: 'Next steps' });
    expect(list.querySelectorAll('li')).toHaveLength(3);
    expect(screen.getByText('Add a pitch')).toHaveTextContent('Add a pitch (done)');
    expect(screen.getByText('Invite players')).toHaveTextContent('(coming soon)');
    expect(screen.getByRole('link', { name: 'Open settings' })).toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = render(<Checklist aria-label="Next steps" items={items} />);

    await expectNoAxeViolations(container);
  });
});
