import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Badge } from '../core/badge';
import { MemberList, MemberRow } from './member-row';

function Example() {
  return (
    <MemberList aria-label="Members">
      <MemberRow
        name="Mira Stonehand"
        detail="mira@example.com"
        badges={<Badge>Accepted</Badge>}
        controls={<button type="button">Remove</button>}
      />
      <MemberRow name="Bram">
        <a href="/characters/1">Aria</a>
      </MemberRow>
    </MemberList>
  );
}

describe('MemberRow', () => {
  it('lists people with detail, badges and controls', () => {
    render(<Example />);

    const [mira, bram] = within(screen.getByRole('list', { name: 'Members' })).getAllByRole('listitem');
    expect(within(mira).getByText('Mira Stonehand')).toBeInTheDocument();
    expect(mira).toHaveTextContent('mira@example.com');
    expect(mira).toHaveTextContent('Accepted');
    expect(within(mira).getByRole('button', { name: 'Remove' })).toBeInTheDocument();
    expect(within(bram).queryByRole('button')).not.toBeInTheDocument();
    expect(within(bram).getByRole('link', { name: 'Aria' })).toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = render(<Example />);

    await expectNoAxeViolations(container);
  });
});
