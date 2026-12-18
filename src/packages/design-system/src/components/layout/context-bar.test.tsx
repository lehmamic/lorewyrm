import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import {
  ContextBar,
  ContextBarActions,
  ContextBarContent,
  ContextBarLabel,
  ContextBarNav,
  ContextBarNavItem,
} from './context-bar';

function Example() {
  return (
    <ContextBar label="World context">
      <ContextBarLabel>World</ContextBarLabel>
      <ContextBarContent>
        No world yet
        <ContextBarNav label="World modes">
          <ContextBarNavItem href="#wiki" icon={<svg data-testid="icon" aria-hidden />}>
            Wiki
          </ContextBarNavItem>
          <ContextBarNavItem asChild active>
            <a href="#members">Members</a>
          </ContextBarNavItem>
        </ContextBarNav>
      </ContextBarContent>
      <ContextBarActions>
        <button type="button">Edit</button>
      </ContextBarActions>
    </ContextBar>
  );
}

describe('ContextBar', () => {
  it('is a labelled region with label, content and actions', () => {
    render(<Example />);

    const region = screen.getByRole('region', { name: 'World context' });
    expect(region).toHaveTextContent('World');
    expect(region).toHaveTextContent('No world yet');
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });

  it('navigates between the modes and marks the active one', () => {
    render(<Example />);

    expect(screen.getByRole('navigation', { name: 'World modes' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Wiki' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Wiki' })).toContainElement(screen.getByTestId('icon'));
    expect(screen.getByRole('link', { name: 'Members' })).toHaveAttribute('aria-current', 'page');
  });

  it('has no axe violations', async () => {
    const { container } = render(<Example />);

    await expectNoAxeViolations(container);
  });
});
