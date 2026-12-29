import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { CompendiumPeekContext } from '../compendium/compendium-peek-context';
import { LinkScopeKind } from '../links/can-link';
import { EntryPeekContext } from '../links/entry-peek-context';
import { createLinkIndex } from '../links/link-index';
import { LinkIndexContext } from '../links/link-index-context';
import { LinkScope } from '../links/link-scope';
import { articleTarget } from '../test/link-fixtures';
import { Providers } from '../test/render-app';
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

  it('opens the peek for an entry link and keeps the link to the entry page', async () => {
    const user = userEvent.setup();
    const open = vi.fn();
    render(
      <RouterProvider
        router={createMemoryRouter([
          {
            path: '/',
            element: (
              <CompendiumPeekContext value={{ campaignId: 'c1', open }}>
                <MarkdownText>{'Cast [Ember Dart](entry:dnd-2024:spell:ember-dart).'}</MarkdownText>
              </CompendiumPeekContext>
            ),
          },
        ])}
      />,
    );

    const link = screen.getByRole('link', { name: 'Ember Dart' });
    expect(link).toHaveAttribute('href', '/campaigns/c1/compendium/entries/dnd-2024%3Aspell%3Aember-dart');

    await user.click(link);

    expect(open).toHaveBeenCalledWith('dnd-2024:spell:ember-dart');
  });

  it('opens the peek from a button outside of a campaign', async () => {
    const user = userEvent.setup();
    const open = vi.fn();
    render(
      <CompendiumPeekContext value={{ campaignId: null, open }}>
        <MarkdownText>{'Cast [Ember Dart](entry:dnd-2024:spell:ember-dart).'}</MarkdownText>
      </CompendiumPeekContext>,
    );

    await user.click(screen.getByRole('button', { name: 'Ember Dart' }));

    expect(open).toHaveBeenCalledWith('dnd-2024:spell:ember-dart');
  });

  it('drops links with an unsafe scheme', () => {
    renderAt('Do not [click](javascript:alert(1)).');

    expect(screen.getByText('click')).not.toHaveAttribute('href', expect.stringContaining('javascript'));
  });

  it('lets references through a custom urlTransform and shows unknown ones as text', async () => {
    const index = createLinkIndex({
      campaignId: 'c1',
      worldId: 'w1',
      targets: [articleTarget('port', 'Port Lantern')],
      types: { loot: [], statblock: [] },
      locale: 'en',
    });
    const element = (
      <EntryPeekContext value={{ open: vi.fn() }}>
        <LinkIndexContext value={index}>
          <LinkScope scope={LinkScopeKind.Campaign}>
            <MarkdownText urlTransform={(url) => `/books/${url}`}>
              {'[a](ref:article:port), [b](ref:article:gone), [c](ref:nonsense) and [d](d).'}
            </MarkdownText>
          </LinkScope>
        </LinkIndexContext>
      </EntryPeekContext>
    );
    render(
      <Providers>
        <RouterProvider router={createMemoryRouter([{ path: '/', element }])} />
      </Providers>,
    );

    expect(await screen.findByRole('link', { name: 'a' })).toHaveAttribute('href', '/worlds/w1/wiki/port');
    expect(screen.getByRole('link', { name: 'd' })).toHaveAttribute('href', '/books/d');
    expect(screen.getAllByRole('link')).toHaveLength(2);
    expect(screen.getByText(/b, c and/)).toBeInTheDocument();
  });
});
