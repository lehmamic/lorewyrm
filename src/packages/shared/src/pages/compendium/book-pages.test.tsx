import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { campaignFixture, createFixtureApi } from '../../test/api-fixtures';
import {
  book,
  bookImageId as imageId,
  bookQueries,
  coverCampaignId,
  depths,
  freeRules,
} from '../../test/book-fixtures';
import { findDetails, queryDetails } from '../../test/find-details';
import { renderApp } from '../../test/render-app';

const shelf = '/campaigns/campaign-1/compendium/books';
const reader = `${shelf}/dnd-2024%3Asample-book`;

function renderBooks(path: string, isOpen = true, cavesText?: string) {
  return renderApp({
    path,
    fetchGraphQL: createFixtureApi({
      campaigns: [campaignFixture()],
      onQuery: bookQueries(isOpen, 'campaign-1', cavesText),
    }),
  });
}

describe('the books of the compendium', () => {
  it('shows the readable books and searches in them', async () => {
    const user = userEvent.setup();
    const { container, router } = renderBooks(shelf);

    expect(await screen.findByRole('link', { name: /Sample Handbook/ })).toHaveAttribute('href', reader);
    await expectNoAxeViolations(container);

    await user.type(screen.getByRole('searchbox', { name: 'Search in all books' }), 'glimmer');

    const results = within(await screen.findByRole('list', { name: 'Search results' }));
    expect(results.getByRole('link', { name: 'Caves' })).toHaveAttribute('href', `${reader}/deep/caves`);
    expect(results.getByText('glimmer', { selector: 'mark' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?q=glimmer');
  });

  it('shows the cover of a book, and its title when the picture is missing', async () => {
    const { container } = renderApp({
      path: shelf,
      fetchGraphQL: createFixtureApi({
        campaigns: [campaignFixture()],
        onQuery: bookQueries(true, 'campaign-1', undefined, {
          ...book,
          coverImageId: imageId,
          coverCampaignId,
        }),
      }),
    });

    const link = await screen.findByRole('link', { name: 'Sample Handbook 2 chapters' });
    const picture = link.querySelector('img')!;
    expect(picture).toHaveAttribute('src', `/images/${imageId}?campaignId=${coverCampaignId}`);
    await expectNoAxeViolations(container);

    fireEvent.error(picture);

    expect(link.querySelector('img')).not.toBeInTheDocument();
    expect(within(link).getAllByText('Sample Handbook')).toHaveLength(2);
    expect(link).toHaveAccessibleName('Sample Handbook 2 chapters');
  });

  it('restores the search from the URL', async () => {
    renderBooks(`${shelf}?q=glimmer`);

    expect(await screen.findByRole('link', { name: 'Caves' })).toHaveAttribute('href', `${reader}/deep/caves`);
    expect(screen.getByRole('searchbox', { name: 'Search in all books' })).toHaveValue('glimmer');
  });

  it('shows an empty shelf without open books', async () => {
    renderBooks(shelf, false);

    expect(await screen.findByText('No books to read')).toBeInTheDocument();
  });
});

describe('BookReaderPage', () => {
  it('restores the search from the URL and keeps it from section to section', async () => {
    const user = userEvent.setup();
    const { router } = renderBooks(`${reader}?q=glimmer`);

    expect(await screen.findByRole('link', { name: 'Caves' })).toHaveAttribute(
      'href',
      `${reader}/deep/caves?q=glimmer`,
    );
    expect(router.state.location).toMatchObject({ pathname: `${reader}/magic/casting`, search: '?q=glimmer' });

    await user.click(await screen.findByRole('link', { name: 'the schools' }));
    await user.click(await screen.findByRole('link', { name: 'Next: Caves' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Caves' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?q=glimmer');
    expect(screen.getByRole('searchbox')).toHaveValue('glimmer');
  });

  it('opens a book at the first section and later at the last read one', async () => {
    const user = userEvent.setup();
    const { router, unmount } = renderBooks(reader);

    expect(await screen.findByRole('heading', { level: 1, name: 'Casting spells' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`${reader}/magic/casting`);

    await user.click(screen.getByRole('link', { name: 'Next: Schools' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Schools' })).toHaveFocus();
    await user.click(screen.getByRole('link', { name: 'Next: Caves' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Caves' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Next/ })).not.toBeInTheDocument();
    unmount();

    renderBooks(reader);

    expect(await screen.findByRole('heading', { level: 1, name: 'Caves' })).toBeInTheDocument();
  });

  it('shows images and follows section and entry links', async () => {
    const user = userEvent.setup();
    const { container } = renderBooks(`${reader}/magic/casting`);

    expect(await screen.findByRole('img', { name: 'A toad' })).toHaveAttribute(
      'src',
      `/images/${imageId}?campaignId=campaign-1`,
    );
    expect(screen.getByRole('img', { name: 'Gone' })).not.toHaveAttribute('src');
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('link', { name: 'Ember Dart' }));
    const peek = within(await findDetails('Ember Dart'));
    await user.click(peek.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(queryDetails()).not.toBeInTheDocument());
    await user.click(screen.getByRole('link', { name: 'the schools' }));

    expect(await screen.findByText('Eight schools.')).toBeInTheDocument();
  });

  it('lists the headings of a section and jumps to them', async () => {
    const user = userEvent.setup();
    const { container } = renderBooks(`${reader}/magic/schools`);

    const headings = within(await screen.findByRole('navigation', { name: 'On this page' }));
    expect(headings.getAllByRole('button').map((button) => button.textContent)).toEqual(['Fire', 'Embers', 'Mist']);
    await expectNoAxeViolations(container);

    await user.click(headings.getByRole('button', { name: 'Mist' }));

    expect(screen.getByRole('heading', { name: 'Mist' })).toHaveFocus();
  });

  it('converts the measures of a section, also in its contents', async () => {
    window.localStorage.setItem('dm-tool-measurement-system', 'metric');
    renderBooks(`${reader}/deep/caves`, true, depths);

    expect(await screen.findByText('The lift is 3 meters wide.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '9 meters down' })).toBeInTheDocument();
  });

  it('converts a search result unless the search term would be lost', async () => {
    window.localStorage.setItem('dm-tool-measurement-system', 'metric');
    const { unmount } = renderBooks(`${shelf}?q=lift`, true, depths);
    expect(await screen.findByText(/is 3 meters wide/)).toBeInTheDocument();
    unmount();

    renderBooks(`${shelf}?q=10 feet`, true, depths);
    expect(await screen.findByText('10 feet', { selector: 'mark' })).toBeInTheDocument();
  });

  it('lists no headings for a section without them', async () => {
    renderBooks(`${reader}/deep/caves`);

    expect(await screen.findByText('The glimmerpond.')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'On this page' })).not.toBeInTheDocument();
  });

  it('marks the open section in the outline and searches in the book', async () => {
    const user = userEvent.setup();
    renderBooks(`${reader}/magic/casting`);

    const outline = within(await screen.findByRole('navigation', { name: 'Contents' }));
    expect(outline.getByRole('link', { name: 'Casting spells' })).toHaveAttribute('aria-current', 'page');
    await user.click(outline.getByRole('button', { name: 'The deep' }));
    expect(await outline.findByRole('link', { name: 'Caves' })).toBeInTheDocument();

    await user.type(screen.getByRole('searchbox', { name: 'Search in this book' }), 'glimmer');
    const results = within(await screen.findByRole('list', { name: 'Search results' }));
    await user.click(results.getByRole('link', { name: 'Caves' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Caves' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toHaveValue('glimmer');
  });

  it('answers a locked book like an unknown one', async () => {
    renderBooks(`${reader}/magic/casting`, false);

    expect(await screen.findByRole('link', { name: 'Back to the books' })).toHaveAttribute('href', shelf);
    expect(screen.queryByText('Sample Handbook')).not.toBeInTheDocument();
  });

  it('says when a section does not exist', async () => {
    renderBooks(`${reader}/magic/nothing`);

    expect(await screen.findByText('This section is not available')).toBeInTheDocument();
  });
});

describe('a link to a heading', () => {
  const caves = [
    '[the mist](section:magic/schools#mist)',
    '[down here](section:deep/caves#%C3%BCber-die-h%C3%B6hle)',
    '[the lift](section:deep/caves#30-feet-down)',
    '[nothing](section:magic/schools#nowhere)',
    '## Über die Höhle',
    'Wet.',
    '## 30 feet down',
    'Dark.',
  ].join('\n\n');
  const scrolls = () => vi.spyOn(Element.prototype, 'scrollIntoView');
  const jumpsOf = (spy: ReturnType<typeof scrolls>) =>
    spy.mock.contexts.map((element, index) => [
      (element as Element).textContent,
      (spy.mock.calls[index]![0] as ScrollIntoViewOptions).behavior,
    ]);

  afterEach(() => vi.restoreAllMocks());

  it('opens the section at the heading when it comes from another one', async () => {
    const user = userEvent.setup();
    const spy = scrolls();
    const { router } = renderBooks(`${reader}/deep/caves`, true, caves);

    await user.click(await screen.findByRole('link', { name: 'the mist' }));

    expect(await screen.findByRole('heading', { name: 'Mist' })).toHaveFocus();
    expect(jumpsOf(spy)).toEqual([['Mist', 'auto']]);
    expect(router.state.location).toMatchObject({ pathname: `${reader}/magic/schools`, hash: '#mist' });
  });

  it('jumps within the section, and again on a second click on the same link', async () => {
    const user = userEvent.setup();
    const spy = scrolls();
    renderBooks(`${reader}/deep/caves`, true, caves);

    await user.click(await screen.findByRole('link', { name: 'down here' }));
    expect(screen.getByRole('heading', { name: 'Über die Höhle' })).toHaveFocus();
    await user.click(screen.getByRole('link', { name: 'down here' }));

    expect(screen.getByRole('heading', { name: 'Über die Höhle' })).toHaveFocus();
    expect(jumpsOf(spy)).toEqual([
      ['Über die Höhle', 'smooth'],
      ['Über die Höhle', 'smooth'],
    ]);
  });

  it('opens at the heading from its address and stays put while the reader searches', async () => {
    const user = userEvent.setup();
    const spy = scrolls();
    const { router } = renderBooks(`${reader}/magic/schools#mist`);
    expect(await screen.findByRole('heading', { name: 'Mist' })).toHaveFocus();

    await user.type(screen.getByRole('searchbox', { name: 'Search in this book' }), 'glimmer');
    await screen.findByRole('list', { name: 'Search results' });

    expect(router.state.location).toMatchObject({ search: '?q=glimmer', hash: '#mist' });
    expect(jumpsOf(spy)).toEqual([['Mist', 'auto']]);
  });

  it('finds a heading whose measure is shown converted', async () => {
    window.localStorage.setItem('dm-tool-measurement-system', 'metric');
    const user = userEvent.setup();
    renderBooks(`${reader}/deep/caves`, true, caves);

    await user.click(await screen.findByRole('link', { name: 'the lift' }));

    expect(screen.getByRole('heading', { name: '9 meters down' })).toHaveFocus();
  });

  it('opens the section at its start when the heading does not exist', async () => {
    const user = userEvent.setup();
    const spy = scrolls();
    renderBooks(`${reader}/deep/caves`, true, caves);

    await user.click(await screen.findByRole('link', { name: 'nothing' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Schools' })).toHaveFocus();
    expect(spy).not.toHaveBeenCalled();
  });

  it('leaves the place to the browser on the way back within the section', async () => {
    const user = userEvent.setup();
    const { router } = renderBooks(`${reader}/deep/caves`, true, caves);
    await user.click(await screen.findByRole('link', { name: 'Previous: Schools' }));
    await user.click(await screen.findByRole('link', { name: 'Next: Caves' }));
    await user.click(await screen.findByRole('link', { name: 'the lift' }));
    document.documentElement.scrollTop = 400;
    const spy = scrolls();

    await act(() => router.navigate(-1));

    expect(router.state.location.hash).toBe('');
    expect(document.documentElement.scrollTop).toBe(400);
    expect(spy).not.toHaveBeenCalled();
  });

  it('leaves the place to the browser on the way back from one heading to another', async () => {
    const user = userEvent.setup();
    const { router } = renderBooks(`${reader}/deep/caves`, true, caves);
    await user.click(await screen.findByRole('link', { name: 'down here' }));
    await user.click(screen.getByRole('link', { name: 'the lift' }));
    const spy = scrolls();

    await act(() => router.navigate(-1));

    expect(decodeURIComponent(router.state.location.hash)).toBe('#über-die-höhle');
    expect(spy).not.toHaveBeenCalled();
  });

  it.each(['', '#30-feet-down'])('keeps the place at "%s" when the language changes', async (hash) => {
    const user = userEvent.setup();
    const german = bookQueries(true, 'campaign-1', 'Im Dunkeln.');
    const english = bookQueries(true, 'campaign-1', caves);
    const { router } = renderApp({
      path: `${reader}/magic/schools`,
      fetchGraphQL: createFixtureApi({
        campaigns: [campaignFixture()],
        onQuery: (name, variables) => (variables.locale === 'de' ? german : english)(name, variables),
      }),
    });
    await screen.findByRole('heading', { level: 1, name: 'Schools' });
    await act(() => router.navigate(`${reader}/deep/caves${hash}`));
    await screen.findByText('Wet.');
    document.documentElement.scrollTop = 400;
    const spy = scrolls();

    await user.click(screen.getByRole('button', { name: 'Profile and settings' }));
    (await screen.findByRole('menuitem', { name: 'Language: English' })).focus();
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(screen.getByRole('menuitemradio', { name: 'Deutsch' })).toHaveFocus());
    await user.keyboard('{Enter}');
    await screen.findByText('Im Dunkeln.');

    expect(document.documentElement.scrollTop).toBe(400);
    expect(spy).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { level: 1, name: 'Caves' })).not.toHaveFocus();
  });
});

describe('an administrator in a campaign', () => {
  it.each([
    [
      `${shelf}?q=nowhere`,
      'Nothing found',
      'Only the free rules and the books that are unlocked in this campaign are searched.',
    ],
    [
      `${reader}/magic/nothing`,
      'This section is not available',
      'It does not exist, or its book is not unlocked in this campaign.',
    ],
  ])('is told at %s that the book may be locked', async (path, title, text) => {
    renderApp({
      path,
      fetchGraphQL: createFixtureApi({
        campaigns: [campaignFixture()],
        isAdministrator: true,
        onQuery: bookQueries(true, 'campaign-1'),
      }),
    });

    await screen.findByRole('link', { name: 'Administration' });
    await screen.findByText(title);
    // Why: the empty state learns about the administrator in an effect after its first paint.
    await act(() => Promise.resolve());
    expect(screen.getByText(text)).toBeInTheDocument();
  });
});

describe('the attribution', () => {
  const renderShown = (path: string, shown: typeof book) =>
    renderApp({
      path,
      fetchGraphQL: createFixtureApi({
        campaigns: [campaignFixture()],
        onQuery: bookQueries(true, 'campaign-1', undefined, shown),
      }),
    });

  it.each([shelf, `${shelf}?q=glimmer`, `${reader}/magic/casting`])(
    'names the source and the license of open rules on %s',
    async (path) => {
      window.localStorage.setItem('dm-tool-measurement-system', 'metric');
      const { container } = renderShown(path, freeRules);

      expect(await screen.findByRole('link', { name: 'CC BY 4.0' })).toHaveAttribute(
        'href',
        'https://creativecommons.org/licenses/by/4.0/',
      );
      expect(screen.getByRole('link', { name: 'Lorewyrm' })).toHaveAttribute('href', 'https://example.com/rules');
      expect(screen.getByText(/10 feet of text/)).toBeInTheDocument();
      await expectNoAxeViolations(container);
    },
  );

  it('names the book and the license when the pack has no attribution', async () => {
    renderShown(shelf, { ...freeRules, attribution: null });

    const license = await screen.findByRole('link', { name: 'CC BY 4.0' });
    expect(license.parentElement).toHaveTextContent('Free Rules · CC BY 4.0');
  });

  it.each([
    [shelf, 'link', /Sample Handbook/],
    [`${reader}/magic/casting`, 'heading', 'Casting spells'],
  ])('shows neither for a licensed book on %s', async (path, role, name) => {
    renderShown(path, book);

    expect(await screen.findByRole(role, { name })).toBeInTheDocument();
    expect(screen.queryByText(/proprietary/)).not.toBeInTheDocument();
  });
});

describe('without a campaign', () => {
  const fullShelf = '/compendium/books';
  const fullReader = `${fullShelf}/dnd-2024%3Asample-book`;

  function renderFull(path: string, hasBooks = true) {
    return renderApp({
      path,
      fetchGraphQL: createFixtureApi({ isAdministrator: true, onQuery: bookQueries(hasBooks, null) }),
    });
  }

  it('shows every book of the rule system and searches in them', async () => {
    const user = userEvent.setup();
    const { container, fetchGraphQL } = renderFull(fullShelf);

    expect(await screen.findByRole('link', { name: /Sample Handbook/ })).toHaveAttribute('href', fullReader);
    expect(screen.getByRole('heading', { level: 1, name: 'Compendium' })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.type(screen.getByRole('searchbox', { name: 'Search in all books' }), 'glimmer');

    expect(await screen.findByRole('link', { name: 'Caves' })).toHaveAttribute('href', `${fullReader}/deep/caves`);
    expect(fetchGraphQL).toHaveBeenCalledWith(
      expect.objectContaining({
        variables: expect.objectContaining({ campaignId: null, systemId: 'dnd-2024', search: 'glimmer' }) as unknown,
      }),
    );
  });

  it('reads a section with its images', async () => {
    renderFull(`${fullReader}/magic/casting`);

    expect(await screen.findByRole('img', { name: 'A toad' })).toHaveAttribute('src', `/images/${imageId}`);
    expect(screen.getByRole('link', { name: 'All books' })).toHaveAttribute('href', `${fullShelf}?system=dnd-2024`);
    expect(screen.getByRole('link', { name: 'Next: Schools' })).toHaveAttribute('href', `${fullReader}/magic/schools`);
  });

  describe('from the administration', () => {
    const adminBook = `/admin/books/${encodeURIComponent(book.bookId)}`;

    it.each([
      ['admin-books', '/admin/books'],
      ['admin-book', adminBook],
    ])('leads back with from=%s after sections, links and a search', async (from, target) => {
      const user = userEvent.setup();
      const { router } = renderFull(`${fullReader}?from=${from}`);
      const back = () => screen.findByRole('link', { name: 'Back to the administration' });

      expect(await back()).toHaveAttribute('href', target);
      expect(router.state.location).toMatchObject({
        pathname: `${fullReader}/magic/casting`,
        search: `?from=${from}`,
      });

      await user.click(await screen.findByRole('link', { name: 'the schools' }));
      await user.click(await screen.findByRole('link', { name: 'Next: Caves' }));
      expect(await screen.findByRole('heading', { level: 1, name: 'Caves' })).toBeInTheDocument();
      expect(await back()).toHaveAttribute('href', target);

      await user.type(screen.getByRole('searchbox', { name: 'Search in this book' }), 'eight');
      const results = within(await screen.findByRole('list', { name: 'Search results' }));
      await user.click(results.getByRole('link', { name: 'Schools' }));
      expect(await screen.findByRole('heading', { level: 1, name: 'Schools' })).toBeInTheDocument();
      expect(Object.fromEntries(new URLSearchParams(router.state.location.search))).toEqual({ from, q: 'eight' });
      expect(await back()).toHaveAttribute('href', target);
      expect(screen.queryByRole('link', { name: 'All books' })).not.toBeInTheDocument();
    });

    it('leads back from a section that does not exist', async () => {
      renderFull(`${fullReader}/magic/nothing?from=admin-book`);

      await screen.findByText('This section is not available');
      await waitFor(() => expect(screen.getAllByRole('link', { name: 'Back to the administration' })).toHaveLength(2));
    });

    it('leads back from a book that does not exist', async () => {
      renderFull(`${fullReader}?from=admin-books`, false);

      expect(await screen.findByRole('link', { name: 'Back to the administration' })).toHaveAttribute(
        'href',
        '/admin/books',
      );
    });

    it('leads anyone else to the shelf', async () => {
      renderApp({
        path: `${fullReader}/magic/casting?from=admin-books`,
        fetchGraphQL: createFixtureApi({ onQuery: bookQueries(true, null) }),
      });

      expect(await screen.findByRole('link', { name: 'All books' })).toHaveAttribute(
        'href',
        `${fullShelf}?system=dnd-2024`,
      );
      expect(screen.queryByRole('link', { name: 'Back to the administration' })).not.toBeInTheDocument();
    });
  });

  it.each([
    [`${fullShelf}?q=nowhere`, 'Try another word.'],
    [`${fullReader}/magic/nothing`, 'It does not exist, or its book is no longer imported.'],
  ])('does not name locked books to an administrator at %s', async (path, text) => {
    renderFull(path);

    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  describe('for a person who is no administrator', () => {
    function renderFree(path: string, hasBooks = true) {
      return renderApp({
        path,
        fetchGraphQL: createFixtureApi({
          campaigns: [],
          onQuery: bookQueries(hasBooks, null, undefined, freeRules),
        }),
      });
    }

    it('shows the free rules and searches in them', async () => {
      const user = userEvent.setup();
      const { container } = renderFree(fullShelf);

      expect(await screen.findByRole('link', { name: /Free Rules/ })).toHaveAttribute('href', fullReader);
      expect(screen.getByText(/^The free rules of every rule system/)).toBeInTheDocument();
      await expectNoAxeViolations(container);

      const search = screen.getByRole('searchbox', { name: 'Search in all books' });
      await user.type(search, 'glimmer');
      expect(await screen.findByRole('link', { name: 'Caves' })).toHaveAttribute('href', `${fullReader}/deep/caves`);

      await user.clear(search);
      await user.type(search, 'nowhere');
      expect(await screen.findByText(/Without a campaign only the free rules are searched/)).toBeInTheDocument();
    });

    it('reads a section with the attribution', async () => {
      renderFree(`${fullReader}/deep/caves`);

      expect(await screen.findByRole('heading', { level: 1, name: 'Caves' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'CC BY 4.0' })).toBeInTheDocument();
    });

    it('says where to find other books when there are no free rules', async () => {
      renderFree(fullShelf, false);

      expect(await screen.findByText(/^There are no free rules with text/)).toBeInTheDocument();
      expect(screen.queryByText('No book with text imported')).not.toBeInTheDocument();
    });

    it('says why a section cannot be read', async () => {
      renderFree(`${fullReader}/magic/nothing`);

      expect(await screen.findByText(/can only be read in a campaign that unlocks it/)).toBeInTheDocument();
    });
  });

  it('says when no book with text is imported', async () => {
    renderFull(fullShelf, false);

    expect(await screen.findByText('No book with text imported')).toBeInTheDocument();
  });
});
