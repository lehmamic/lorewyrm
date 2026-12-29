import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { bookFixture, bookOwnerFixture, createFixtureApi, type FixtureApiOptions } from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';

const handbookId = 'dnd-2024:phb-2024';
const handbookPath = `/admin/books/${encodeURIComponent(handbookId)}`;
const handbook = bookFixture({ ownerCount: 5, ownerNames: ['Ada', 'Bob', 'Cleo'] });
const ada = bookOwnerFixture({ bookIds: [handbookId] });
const bob = bookOwnerFixture({ id: 'owner-2', displayName: 'Bob', email: 'bob@example.com' });

function renderAdmin(path: string, options: FixtureApiOptions = {}) {
  return renderApp({
    path,
    fetchGraphQL: createFixtureApi({
      isAdministrator: true,
      books: [handbook, bookFixture({ id: 'dnd-2024:mm-2024', name: 'Monster Manual' })],
      bookOwners: [ada, bob],
      ...options,
    }),
  });
}

describe('AdminBooks', () => {
  it('lists every licensed book with its pack and who has it', async () => {
    const { container, router, fetchGraphQL } = renderAdmin('/admin');

    const table = within(await screen.findByRole('table', { name: 'Books' }));
    expect(router.state.location.pathname).toBe('/admin/books');
    expect(table.getByRole('link', { name: "Player's Handbook" })).toHaveAttribute('href', handbookPath);
    const row = table.getByRole('row', { name: /Player's Handbook/ });
    expect(row).toHaveTextContent('D&D 2024');
    expect(row).toHaveTextContent('1.2.0');
    expect(row).toHaveTextContent('1,200');
    expect(row).toHaveTextContent('Ada, Bob, Cleo and 2 more');
    expect(table.getByRole('row', { name: /Monster Manual/ })).toHaveTextContent('Nobody');
    expect(fetchGraphQL).not.toHaveBeenCalledWith(
      expect.objectContaining({ query: expect.stringContaining('includeOpen') as unknown }),
    );
    await expectNoAxeViolations(container);
  });

  it('shows the covers and opens a book with text without opening its details', async () => {
    const user = userEvent.setup();
    const { container, router } = renderAdmin('/admin/books', {
      books: [
        { ...handbook, coverImageId: 'cover-1' },
        bookFixture({ id: 'dnd-2024:mm-2024', name: 'Monster Manual', hasText: false }),
      ],
    });

    const withText = await screen.findByRole('row', { name: /Player's Handbook/ });
    expect(withText.querySelector('img')).toHaveAttribute('src', '/images/cover-1');
    const withoutText = screen.getByRole('row', { name: /Monster Manual/ });
    expect(withoutText).toHaveTextContent('No text');
    expect(within(withoutText).queryByRole('link', { name: /^Read/ })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(within(withText).getByRole('link', { name: "Read Player's Handbook" }));
    await waitFor(() =>
      expect(router.state.location).toMatchObject({
        pathname: `/compendium/books/${encodeURIComponent(handbookId)}`,
        search: '?from=admin-books',
      }),
    );
  });

  it('says how to import a book when there is none', async () => {
    renderAdmin('/admin/books', { books: [] });

    expect(await screen.findByText('No book imported')).toBeInTheDocument();
    expect(screen.getByText(/packs:upload/)).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'Books' })).not.toBeInTheDocument();
  });
});

describe('AdminBook', () => {
  it('shows who has the book, revokes it and keeps the person for the undo', async () => {
    const user = userEvent.setup();
    const onMutation = vi.fn((name: string) =>
      name === 'useRevokeBookMutation'
        ? { revokeBook: { bookOwner: { ...ada, bookIds: [] }, errors: null } }
        : { assignBook: { bookOwner: ada, errors: null } },
    );
    const { container } = renderAdmin(handbookPath, { onMutation });

    const row = await screen.findByRole('group', { name: 'Ada' });
    expect(screen.queryByRole('group', { name: 'Bob' })).not.toBeInTheDocument();
    expect(within(row).getAllByRole('switch')).toHaveLength(1);
    await expectNoAxeViolations(container);

    const toggle = within(row).getByRole('switch', { name: "Player's Handbook" });
    await user.click(toggle);
    await waitFor(() => expect(toggle).not.toBeChecked());
    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(toggle).toBeChecked());
    expect(onMutation).toHaveBeenLastCalledWith('useAssignBookMutation', { userId: 'owner-1', bookId: handbookId });
  });

  it('assigns the book from the list of everyone', async () => {
    const user = userEvent.setup();
    const onMutation = vi.fn(() => ({ assignBook: { bookOwner: { ...bob, bookIds: [handbookId] }, errors: null } }));
    renderAdmin(handbookPath, { bookOwners: [bob], onMutation });

    expect(await screen.findByText('Not assigned to anyone yet')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show everyone' }));
    const toggle = within(await screen.findByRole('group', { name: 'Bob' })).getByRole('switch');
    await user.click(toggle);

    await waitFor(() => expect(toggle).toBeChecked());
    expect(onMutation).toHaveBeenCalledWith('useAssignBookMutation', { userId: 'owner-2', bookId: handbookId });
  });

  it('asks for another search when nobody with the book matches', async () => {
    const user = userEvent.setup();
    renderAdmin(handbookPath);
    await screen.findByRole('group', { name: 'Ada' });

    await user.type(screen.getByRole('searchbox', { name: 'Search people' }), 'bob');

    expect(await screen.findByText('No user found')).toBeInTheDocument();
  });

  it('links into the reader when the book has text, and says so when it has none', async () => {
    const { container, unmount } = renderAdmin(handbookPath, { books: [{ ...handbook, coverImageId: 'cover-1' }] });
    expect(await screen.findByRole('link', { name: 'Read the book' })).toHaveAttribute(
      'href',
      `/compendium/books/${encodeURIComponent(handbookId)}?from=admin-book`,
    );
    expect(screen.queryByText(/^This book has no text to read/)).not.toBeInTheDocument();
    expect(container.querySelector('img[src="/images/cover-1"]')).toBeInTheDocument();
    unmount();

    renderAdmin(handbookPath, { books: [{ ...handbook, hasText: false }] });
    expect(await screen.findByText(/^This book has no text to read/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Read the book' })).not.toBeInTheDocument();
  });

  it('assigns nothing when the book is not imported', async () => {
    renderAdmin('/admin/books/dnd-2024%3Asrd');

    expect(await screen.findByText('This book is not imported')).toBeInTheDocument();
    expect(screen.getByText('No active content pack on this server has it.')).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  });

  it('shows the facts of an open book and assigns it to nobody', async () => {
    const srd = bookFixture({ id: 'dnd-2024:srd', name: 'Reference Document', isLicensed: false });
    renderAdmin('/admin/books/dnd-2024%3Asrd', { books: [srd] });

    expect(await screen.findByRole('region', { name: 'Reference Document' })).toBeInTheDocument();
    expect(screen.getByText('This book is open to everyone and needs no assignment.')).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  it('restores who is shown and the search from the URL', async () => {
    renderAdmin(`${handbookPath}?people=everyone&q=bob`);

    expect(await screen.findByRole('group', { name: 'Bob' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Ada' })).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Everyone' })).toBeChecked();
    expect(screen.getByRole('searchbox', { name: 'Search people' })).toHaveValue('bob');
  });

  it('ignores an unknown value and goes back to the filter before', async () => {
    const user = userEvent.setup();
    const { router } = renderAdmin(`${handbookPath}?people=nobody`);
    await screen.findByRole('group', { name: 'Ada' });
    expect(screen.getByRole('radio', { name: 'Has this book' })).toBeChecked();

    await user.click(screen.getByRole('radio', { name: 'Everyone' }));
    expect(await screen.findByRole('group', { name: 'Bob' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?people=everyone');

    await act(() => router.navigate(-1));
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Bob' })).not.toBeInTheDocument());
  });
});
