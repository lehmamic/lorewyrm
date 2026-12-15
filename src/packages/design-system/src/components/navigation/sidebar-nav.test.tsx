import { render, screen } from '@testing-library/react';
import { Swords } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { NavItem, NavList, NavSection } from './sidebar-nav';

function Example() {
  return (
    <NavList label="Main">
      <NavSection label="Campaign">
        <NavItem href="/sessions" active icon={<Swords aria-hidden />} badge={3}>
          Sessions
        </NavItem>
        <NavItem asChild>
          <a href="/party">Party</a>
        </NavItem>
      </NavSection>
    </NavList>
  );
}

describe('NavList', () => {
  it('marks the active item as current page', () => {
    render(<Example />);

    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Sessions/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Party' })).not.toHaveAttribute('aria-current');
  });

  it('renders the child link with asChild', () => {
    render(<Example />);

    expect(screen.getByRole('link', { name: 'Party' })).toHaveAttribute('href', '/party');
  });

  it('shows the badge', () => {
    render(<Example />);

    expect(screen.getByRole('link', { name: /Sessions/ })).toHaveTextContent('3');
  });

  it('has no axe violations', async () => {
    const { container } = render(<Example />);

    await expectNoAxeViolations(container);
  });
});
