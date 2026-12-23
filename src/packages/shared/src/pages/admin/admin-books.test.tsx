import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { bookFixture, bookOwnerFixture, createFixtureApi, type FixtureApiOptions } from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';

const handbookId = 'dnd-2024:phb-2024';
const handbookPath = `/admin/books/${encodeURIComponent(handbookId)}`;
const handbook = bookFixture({ ownerCount: 5, ownerNames: ['Ada', 'Bob', 'Cleo'] });
const srd = bookFixture({ id: 'dnd-2024:srd', name: 'SRD 5.2', isLicensed: false });
const ada = bookOwnerFixture({ bookIds: [handbookId] });
const bob = bookOwnerFixture({ id: 'owner-2', displayName: 'Bob', email: 'bob@example.com' });

function renderAdmin(path: string, options: FixtureApiOptions = {}) {
  return renderApp({
    path,
    fetchGraphQL: createFixtureApi({
      isAdministrator: true,
      books: [handbook, bookFixture({ id: 'dnd-2024:mm-2024', name: 'Monster Manual' }), srd],
      bookOwners: [ada, bob],
      ...options,
    }),
  });
}

describe('AdminBooks', () => {
  it('lists every source with its pack and who has it', async () => {
    const { container, router } = renderAdmin('/admin');

    const table = within(await screen.findByRole('table', { name: 'Books' }));
    expect(router.state.location.pathname).toBe('/admin/books');
    expect(table.getByRole('link', { name: "Player's Handbook" })).toHaveAttribute('href', handbookPath);
    const row = table.getByRole('row', { name: /Player's Handbook/ });
    expect(row).toHaveTextContent('D&D 2024');
    expect(row).toHaveTextContent('1.2.0');
    expect(row).toHaveTextContent('1,200');
    expect(row).toHaveTextContent('Ada, Bob, Cleo and 2 more');
    expect(table.getByRole('row', { name: /Monster Manual/ })).toHaveTextContent('Nobody');
    expect(table.getByRole('row', { name: /SRD 5.2/ })).toHaveTextContent('Open to everyone');
    await expectNoAxeViolations(container);
  });

  it('says how to import a book when only the open rules are there', async () => {
    renderAdmin('/admin/books', { books: [srd] });

    expect(await screen.findByText('No book imported')).toBeInTheDocument();
    expect(screen.getByText(/packs:upload/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'SRD 5.2' })).toBeInTheDocument();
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

  it('links into the reader only when the book has text', async () => {
    const readable = { __typename: 'ReadableBook', bookId: handbookId };
    const { unmount } = renderAdmin(handbookPath, { onQuery: () => ({ readableBooks: [readable] }) });
    expect(await screen.findByRole('link', { name: 'Read the book' })).toHaveAttribute(
      'href',
      `/compendium/books/${encodeURIComponent(handbookId)}`,
    );
    unmount();

    renderAdmin(handbookPath);
    await screen.findByRole('group', { name: 'Ada' });
    expect(screen.queryByRole('link', { name: 'Read the book' })).not.toBeInTheDocument();
  });

  it('assigns nothing for open rules', async () => {
    renderAdmin('/admin/books/dnd-2024%3Asrd');

    expect(await screen.findByText('Open to everyone')).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  });

  it('says when the book is not imported', async () => {
    renderAdmin('/admin/books/dnd-2024%3Agone');

    expect(await screen.findByText('This book is not imported')).toBeInTheDocument();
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
