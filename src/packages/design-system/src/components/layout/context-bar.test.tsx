import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import {
  ContextBar,
  ContextBarActions,
  ContextBarContent,
  ContextBarLabel,
  ContextBarNav,
  ContextBarNavItem,
  ContextBarSubNav,
} from './context-bar';

function Example() {
  return (
    <>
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
      <ContextBarSubNav label="Members">
        <ContextBarNavItem href="#guests">Guests</ContextBarNavItem>
      </ContextBarSubNav>
    </>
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

  it('marks the mode above a page in the second row as current, but not as the page', () => {
    render(
      <ContextBarNav label="Modes">
        <ContextBarNavItem href="#plan" aria-current="true">
          Plan
        </ContextBarNavItem>
      </ContextBarNav>,
    );

    expect(screen.getByRole('link', { name: 'Plan' })).toHaveAttribute('aria-current', 'true');
  });

  it('has no axe violations', async () => {
    const { container } = render(<Example />);

    await expectNoAxeViolations(container);
  });
});

describe('ContextBarNav in a narrow window', () => {
  const width = { scroll: 600, client: 200 };

  function renderNarrow(active: string) {
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(width.scroll);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(width.client);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return this.tagName === 'NAV' ? new DOMRect(0, 0, width.client, 40) : new DOMRect(500, 0, 100, 40);
    });
    const example = (current: string) => (
      <ContextBarNav label="Modes">
        {['One', 'Two'].map((name) => (
          <ContextBarNavItem key={name} href="#x" active={name === current}>
            {name}
          </ContextBarNavItem>
        ))}
      </ContextBarNav>
    );
    const { rerender } = render(example(active));

    return { nav: screen.getByRole('navigation'), activate: (current: string) => rerender(example(current)) };
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('scrolls the active item into view, also when it changes', async () => {
    const { nav, activate } = renderNarrow('Two');
    expect(nav.scrollLeft).toBe(450);

    nav.scrollLeft = 0;
    await act(async () => {
      activate('One');
      await Promise.resolve();
    });

    expect(nav.scrollLeft).toBe(450);
  });

  it('shows on which side more items follow', () => {
    const { nav } = renderNarrow('None');
    expect(nav).not.toHaveAttribute('data-more-start');
    expect(nav).toHaveAttribute('data-more-end');

    nav.scrollLeft = width.scroll - width.client;
    fireEvent.scroll(nav);

    expect(nav).toHaveAttribute('data-more-start');
    expect(nav).not.toHaveAttribute('data-more-end');
  });
});
