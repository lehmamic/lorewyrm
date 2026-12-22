import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { AppShell, AppShellMain } from './app-shell';
import { AppShellAside } from './app-shell-aside';

function Example() {
  const [width, setWidth] = useState(400);

  return (
    <AppShell
      header={<header>Lorewyrm</header>}
      aside={
        <AppShellAside
          label="Agent"
          resizeLabel="Width of the panel"
          width={width}
          minWidth={320}
          maxWidth={420}
          onWidthChange={setWidth}
        >
          Panel
        </AppShellAside>
      }
    >
      <AppShellMain>Content</AppShellMain>
    </AppShell>
  );
}

const handle = () => screen.getByRole('separator', { name: 'Width of the panel' });

describe('AppShellAside', () => {
  it('sits next to the main content', () => {
    render(<Example />);

    expect(screen.getByRole('main')).toHaveTextContent('Content');
    expect(screen.getByRole('complementary', { name: 'Agent' })).toHaveTextContent('Panel');
  });

  it('changes its width with the keyboard and stays inside the limits', async () => {
    const user = userEvent.setup();
    render(<Example />);
    handle().focus();

    await user.keyboard('{ArrowRight}');
    expect(handle()).toHaveAttribute('aria-valuenow', '376');
    await user.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(handle()).toHaveAttribute('aria-valuenow', '420');
    await user.keyboard('{Home}');
    expect(handle()).toHaveAttribute('aria-valuenow', '320');
  });

  it('changes its width by dragging the edge', () => {
    render(<Example />);

    fireEvent.pointerDown(handle(), { clientX: 600, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientX: 650, pointerId: 1 });
    expect(handle()).toHaveAttribute('aria-valuenow', '350');
    fireEvent.pointerUp(handle(), { pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientX: 600, pointerId: 1 });
    expect(handle()).toHaveAttribute('aria-valuenow', '350');
  });

  it('puts the tool panel before the aside and the rail at the edge', () => {
    render(
      <AppShell
        header={<header>Lorewyrm</header>}
        aside={<aside aria-label="Agent" />}
        toolPanel={<aside aria-label="Details" />}
        toolRail={<nav aria-label="Tools" />}
      >
        <AppShellMain>Content</AppShellMain>
      </AppShell>,
    );
    const order = [...screen.getByRole('main').parentElement!.children].map((element) =>
      element.getAttribute('aria-label'),
    );

    expect(order).toEqual([null, 'Details', 'Agent', 'Tools']);
  });

  it('has no axe violations', async () => {
    const { container } = render(<Example />);

    await expectNoAxeViolations(container);
  });
});
