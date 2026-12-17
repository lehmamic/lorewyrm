import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@dm-tool/design-system/testing';

import { MarkdownText } from './markdown-text';

function renderAt(markdown: string) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <MarkdownText>{markdown}</MarkdownText> },
      { path: '/campaigns/:id', element: <p>Campaign page</p> },
    ],
    { initialEntries: ['/'] },
  );

  return render(<RouterProvider router={router} />);
}

describe('MarkdownText', () => {
  it('navigates internal links through the router', async () => {
    const user = userEvent.setup();
    const { container } = renderAt('See [the campaign](/campaigns/abc).');

    const link = screen.getByRole('link', { name: 'the campaign' });
    expect(link).toHaveAttribute('href', '/campaigns/abc');
    expect(link).not.toHaveAttribute('target');
    await expectNoAxeViolations(container);

    await user.click(link);

    expect(await screen.findByText('Campaign page')).toBeInTheDocument();
  });

  it('scrolls to in-page anchors without changing the route', async () => {
    const user = userEvent.setup();
    renderAt('Jump to [the target](#target).');
    const target = document.createElement('div');
    target.id = 'target';
    const scrollIntoView = vi.fn();
    target.scrollIntoView = scrollIntoView;
    document.body.append(target);

    const link = screen.getByRole('link', { name: 'the target' });
    expect(link).toHaveAttribute('href', '#target');

    await user.click(link);

    expect(screen.getByRole('link', { name: 'the target' })).toBeInTheDocument();
    expect(scrollIntoView).toHaveBeenCalledOnce();
    target.remove();
  });

  it('opens external links in a new tab', () => {
    renderAt('Visit [the wiki](https://example.com/wiki).');

    const link = screen.getByRole('link', { name: 'the wiki' });
    expect(link).toHaveAttribute('href', 'https://example.com/wiki');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noreferrer noopener');
  });
});
