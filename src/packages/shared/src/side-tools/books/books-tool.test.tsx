import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { viewport } from '@lorewyrm/design-system';
import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { campaignFixture, createFixtureApi } from '../../test/api-fixtures';
import { book, bookQueries, freeRules } from '../../test/book-fixtures';
import { findDetails } from '../../test/find-details';
import { renderApp } from '../../test/render-app';

const campaign = '/campaigns/campaign-1';
const reader = `${campaign}/compendium/books/dnd-2024%3Asample-book`;
const castingEntry = `${book.bookId}/magic/casting`;
const at = (entry: string, path = campaign) => `${path}?tool=books&entry=${encodeURIComponent(entry)}`;

afterEach(() => vi.restoreAllMocks());

function open(path: string, onQuery = bookQueries(true)) {
  const app = renderApp({
    path,
    fetchGraphQL: createFixtureApi({
      campaigns: [campaignFixture(), campaignFixture({ id: 'campaign-2', name: 'The Second Tide' })],
      onQuery,
    }),
  });
  const entry = () => new URLSearchParams(app.router.state.location.search).get('entry');

  return { ...app, user: userEvent.setup(), entry };
}

const findPanel = async () => within(await screen.findByRole('complementary', { name: 'Tool: Books' }));

describe('books tool', () => {
  it('opens a book from the shelf beside the page and keeps the place in the URL', async () => {
    const { user, router, entry, container } = open(campaign);
    const tools = within(await screen.findByRole('navigation', { name: 'Tools' }));
    expect(tools.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([
      'Compendium',
      'Books',
      'Details',
    ]);

    await user.click(tools.getByRole('button', { name: 'Books' }));
    const panel = await findPanel();
    const card = await panel.findByRole('link', { name: /Sample Handbook/ });
    expect(card).toHaveAttribute('href', reader);
    await expectNoAxeViolations(container);
    await user.click(card);

    expect(await panel.findByRole('heading', { level: 3, name: 'Casting spells' })).toBeInTheDocument();
    expect(panel.getByRole('heading', { level: 2, name: 'Sample Handbook' })).toBeInTheDocument();
    expect(entry()).toBe(castingEntry);
    expect(router.state.location.pathname).toBe(campaign);
    await expectNoAxeViolations(container);
  });

  it('asks for the books of the campaign only, and says so when there are none', async () => {
    const { fetchGraphQL } = open(`${campaign}?tool=books`, bookQueries(false));

    expect(await (await findPanel()).findByText('No books to read')).toBeInTheDocument();
    expect(fetchGraphQL).toHaveBeenCalledWith(
      expect.objectContaining({
        query: expect.stringContaining('query booksToolShelfQuery') as unknown,
        variables: expect.objectContaining({ campaignId: 'campaign-1', systemId: null }) as unknown,
      }),
    );
  });

  it('reads and searches in the campaign only', async () => {
    const { user, fetchGraphQL } = open(at(castingEntry));
    const panel = await findPanel();
    await user.click(await panel.findByRole('button', { name: 'Contents' }));
    await user.type(panel.getByRole('searchbox', { name: 'Search in this book' }), 'glimmer');
    await panel.findByRole('link', { name: 'Caves' });

    for (const name of ['booksToolReaderQuery', 'bookSectionViewQuery', 'bookSearchResultsQuery']) {
      expect(fetchGraphQL).toHaveBeenCalledWith(
        expect.objectContaining({
          query: expect.stringContaining(`query ${name}`) as unknown,
          variables: expect.objectContaining({ campaignId: 'campaign-1' }) as unknown,
        }),
      );
    }
  });

  it('puts the headings of the text below the title of the section', async () => {
    open(at(`${book.bookId}/magic/schools`));
    const panel = await findPanel();
    await panel.findByText('Eight schools.');

    expect(panel.getAllByRole('heading').map(({ tagName, textContent }) => `${tagName} ${textContent}`)).toEqual([
      'H2 Sample Handbook',
      'H3 Schools',
      'H4 Fire',
      'H5 Embers',
      'H4 Mist',
    ]);
  });

  it('shows the text and not the contents after Back and Forward', async () => {
    const { user, router } = open(at(castingEntry));
    const panel = await findPanel();
    await user.click(await panel.findByRole('link', { name: 'Next: Schools' }));
    await panel.findByText('Eight schools.');
    await user.click(panel.getByRole('button', { name: 'Contents' }));

    await act(() => router.navigate(-1));
    await panel.findByRole('heading', { name: 'Casting spells' });
    await act(() => router.navigate(1));

    expect(await panel.findByText('Eight schools.')).toBeVisible();
    expect(panel.getByRole('button', { name: 'Contents' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('does not take back the place that was read in the large reader since', async () => {
    const { user } = open(at(castingEntry));
    await user.click(await (await findPanel()).findByRole('link', { name: 'Open in the large reader' }));
    await user.click(await screen.findByRole('link', { name: 'Next: Schools' }));
    await screen.findByRole('heading', { level: 1, name: 'Schools' });

    await user.click(screen.getByRole('button', { name: 'Books' }));
    const panel = await findPanel();
    await panel.findByRole('heading', { name: 'Casting spells' });
    await user.click(panel.getByRole('button', { name: 'All books' }));
    await user.click(await panel.findByRole('link', { name: /Sample Handbook/ }));

    expect(await panel.findByRole('heading', { level: 3, name: 'Schools' })).toBeInTheDocument();
  });

  it('shows nothing of a book that cannot be read here', async () => {
    const { user, entry } = open(at(castingEntry), bookQueries(false));
    const panel = await findPanel();

    expect(await panel.findByText('This book is not available')).toBeInTheDocument();
    await user.click(panel.getByRole('button', { name: 'All books' }));

    expect(await panel.findByText('No books to read')).toBeInTheDocument();
    expect(entry()).toBeNull();
  });

  it('searches in all books, opens a hit and comes back to the search', async () => {
    const { user, entry } = open(`${campaign}?tool=books`);
    const panel = await findPanel();
    await user.type(await panel.findByRole('searchbox', { name: 'Search in all books' }), 'glimmer');
    await user.click(await panel.findByRole('link', { name: 'Caves' }));

    expect(await panel.findByText('The glimmerpond.')).toBeInTheDocument();
    expect(entry()).toBe(`${book.bookId}/deep/caves`);

    await user.click(panel.getByRole('button', { name: 'Back' }));
    expect(await panel.findByRole('searchbox', { name: 'Search in all books' })).toHaveValue('glimmer');
    expect(panel.getByRole('link', { name: 'Caves' })).toBeInTheDocument();
  });

  it('follows links to sections in the tool and links to entries in the details', async () => {
    const { user, router, entry } = open(at(castingEntry));
    const panel = await findPanel();

    await user.click(await panel.findByRole('link', { name: 'Ember Dart' }));
    await findDetails('Ember Dart');
    await user.click(screen.getByRole('button', { name: 'Books' }));
    expect(entry()).toBe(castingEntry);

    await user.click((await findPanel()).getByRole('link', { name: 'the schools' }));
    expect(await (await findPanel()).findByText('Eight schools.')).toBeInTheDocument();
    expect(entry()).toBe(`${book.bookId}/magic/schools`);
    expect(router.state.location.pathname).toBe(campaign);

    await act(() => router.navigate(-1));
    expect(await (await findPanel()).findByRole('heading', { name: 'Casting spells' })).toBeInTheDocument();
  });

  it('reaches every section over the contents and the search in the book', async () => {
    const { user, container } = open(at(castingEntry));
    const panel = await findPanel();
    await user.click(await panel.findByRole('button', { name: 'Contents' }));

    const outline = within(panel.getByRole('navigation', { name: 'Contents' }));
    expect(outline.getByRole('link', { name: 'Casting spells' })).toHaveAttribute('aria-current', 'page');
    await expectNoAxeViolations(container);
    await user.click(outline.getByRole('link', { name: 'Schools' }));
    expect(await panel.findByText('Eight schools.')).toBeVisible();
    expect(panel.queryByRole('navigation', { name: 'Contents' })).not.toBeInTheDocument();

    await user.click(panel.getByRole('button', { name: 'Contents' }));
    await user.type(panel.getByRole('searchbox', { name: 'Search in this book' }), 'glimmer');
    await user.click(await panel.findByRole('link', { name: 'Caves' }));
    expect(await panel.findByText('The glimmerpond.')).toBeVisible();
  });

  it('keeps the book on the next page and starts at the last read section later', async () => {
    const { user, router, entry, unmount } = open(at(castingEntry));
    const panel = await findPanel();
    await user.click(await panel.findByRole('link', { name: 'Next: Schools' }));
    await panel.findByText('Eight schools.');

    await act(() => router.navigate(`${campaign}/npcs`));
    await waitFor(() => expect(entry()).toBe(`${book.bookId}/magic/schools`));
    expect(await (await findPanel()).findByText('Eight schools.')).toBeInTheDocument();
    unmount();

    const later = open(`${campaign}?tool=books`);
    await later.user.click(await (await findPanel()).findByRole('link', { name: /Sample Handbook/ }));
    expect(await (await findPanel()).findByText('Eight schools.')).toBeInTheDocument();
  });

  it('leaves the book behind when another campaign opens', async () => {
    const { router, entry } = open(at(castingEntry));
    await (await findPanel()).findByRole('heading', { name: 'Casting spells' });

    await act(() => router.navigate('/campaigns/campaign-2'));

    expect(await (await findPanel()).findByRole('searchbox', { name: 'Search in all books' })).toBeInTheDocument();
    expect(entry()).toBeNull();
  });

  it('opens the same place in the large reader and closes', async () => {
    const { user, router } = open(at(`${book.bookId}/deep/caves`));

    await user.click(await (await findPanel()).findByRole('link', { name: 'Open in the large reader' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Caves' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`${reader}/deep/caves`);
    expect(screen.queryByRole('complementary', { name: 'Tool: Books' })).not.toBeInTheDocument();
  });

  it('shows the free rules with their source outside a campaign', async () => {
    const { user } = open('/campaigns?tool=books', bookQueries(true, null, undefined, freeRules));
    const panel = await findPanel();
    expect(await panel.findByRole('link', { name: 'CC BY 4.0' })).toBeInTheDocument();

    await user.click(panel.getByRole('link', { name: /Free Rules/ }));

    expect(await panel.findByRole('heading', { name: 'Casting spells' })).toBeInTheDocument();
    expect(panel.getByRole('link', { name: 'CC BY 4.0' })).toBeInTheDocument();
  });

  it('jumps to a heading, comes back and keeps the heading for the large reader', async () => {
    const spy = vi.spyOn(Element.prototype, 'scrollIntoView');
    const caves = '[the mist](section:magic/schools#mist)\n\n[below](section:deep/caves#below)\n\n## Below';
    const { user, router, entry } = open(at(`${book.bookId}/deep/caves`), bookQueries(true, 'campaign-1', caves));
    const panel = await findPanel();

    const below = await panel.findByRole('link', { name: 'below' });
    await user.click(below);
    const heading = panel.getByRole('heading', { name: 'Below' });
    expect(heading).toHaveFocus();
    expect(entry()).toBe(`${book.bookId}/deep/caves#below`);
    // Why: the same node proves that the jump within the section did not build the text anew.
    expect(below).toBeInTheDocument();

    spy.mockClear();
    await user.click(below);
    expect(heading).toHaveFocus();
    expect(spy).toHaveBeenCalledExactlyOnceWith({ block: 'start', behavior: 'smooth' });

    spy.mockClear();
    await user.click(panel.getByRole('button', { name: 'Back' }));
    expect(entry()).toBe(`${book.bookId}/deep/caves`);
    expect(spy.mock.contexts).toEqual([panel.getByRole('heading', { level: 3, name: 'Caves' })]);

    spy.mockClear();
    await user.click(panel.getByRole('link', { name: 'the mist' }));
    expect(await panel.findByRole('heading', { name: 'Mist' })).toHaveFocus();
    expect(spy).toHaveBeenCalledExactlyOnceWith({ block: 'start', behavior: 'auto' });

    await user.click(panel.getByRole('link', { name: 'Open in the large reader' }));
    expect(await screen.findByRole('heading', { name: 'Mist' })).toHaveFocus();
    expect(router.state.location).toMatchObject({ pathname: `${reader}/magic/schools`, hash: '#mist' });
  });

  it('is a sheet from below on a phone', async () => {
    const real = window.matchMedia.bind(window);
    const matching: string[] = [viewport.belowLaptop, viewport.phone];
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) => ({ ...real(query), matches: matching.includes(query) }) as MediaQueryList,
    );
    const { user } = open(campaign);
    await user.click(await screen.findByRole('button', { name: 'Tools' }));
    const sheet = within(await screen.findByRole('dialog', { name: 'Compendium' }));
    await user.click(sheet.getByRole('button', { name: 'Books' }));

    await user.click(await sheet.findByRole('link', { name: /Sample Handbook/ }));

    expect(await sheet.findByRole('heading', { name: 'Casting spells' })).toBeInTheDocument();
    await expectNoAxeViolations(await screen.findByRole('dialog', { name: 'Books' }));
  });
});
