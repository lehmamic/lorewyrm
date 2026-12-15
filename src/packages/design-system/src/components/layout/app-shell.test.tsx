import { render, screen } from '@testing-library/react';
import { LayoutDashboard } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import {
  AppShell,
  AppShellActions,
  AppShellBrand,
  AppShellHeader,
  AppShellMain,
  AppShellNav,
  AppShellNavItem,
} from './app-shell';
import { ContextBar, ContextBarLabel } from './context-bar';

function Example() {
  return (
    <AppShell
      header={
        <AppShellHeader>
          <AppShellBrand>Lorewyrm</AppShellBrand>
          <AppShellNav label="Areas">
            <AppShellNavItem href="/" active icon={<LayoutDashboard aria-hidden />}>
              Dashboard
            </AppShellNavItem>
            <AppShellNavItem asChild>
              <a href="/campaigns">Campaigns</a>
            </AppShellNavItem>
          </AppShellNav>
          <AppShellActions>
            <button type="button">Profile</button>
          </AppShellActions>
        </AppShellHeader>
      }
      contextBar={
        <ContextBar label="Campaign context">
          <ContextBarLabel>Campaign</ContextBarLabel>
        </ContextBar>
      }
    >
      <AppShellMain>Content</AppShellMain>
    </AppShell>
  );
}

describe('AppShell', () => {
  it('renders the landmarks', () => {
    render(<Example />);

    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Areas' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Campaign context' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveTextContent('Content');
  });

  it('marks the active area as current page', () => {
    render(<Example />);

    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Campaigns' })).not.toHaveAttribute('aria-current');
  });

  it('renders the child link with asChild', () => {
    render(<Example />);

    expect(screen.getByRole('link', { name: 'Campaigns' })).toHaveAttribute('href', '/campaigns');
  });

  it('has no axe violations', async () => {
    const { container } = render(<Example />);

    await expectNoAxeViolations(container);
  });
});
