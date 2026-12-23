import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { bookOwnerFixture, createFixtureApi, type FixtureApiOptions } from '../../test/api-fixtures';
import { deferred } from '../../test/deferred';
import { renderApp } from '../../test/render-app';

const ada = bookOwnerFixture({ bookIds: ['dnd-2024:phb-2024'] });
const bob = bookOwnerFixture({ id: 'owner-2', displayName: 'Bob', email: 'bob@example.com' });

function renderBooks(options: FixtureApiOptions = {}, search = '') {
  return renderApp({
    path: `/admin/users${search}`,
    fetchGraphQL: createFixtureApi({ isAdministrator: true, bookOwners: [ada, bob], ...options }),
  });
}

describe('AdminUsers', () => {
  it('lists people with their books', async () => {
    const { container } = renderBooks();

    const row = await screen.findByRole('group', { name: 'Ada' });
    expect(row).toHaveTextContent('ada@example.com');
    expect(within(row).getByRole('switch', { name: "Player's Handbook" })).toBeChecked();
    expect(within(row).getByRole('switch', { name: 'Monster Manual' })).not.toBeChecked();
    expect(screen.getByRole('link', { name: 'People' })).toHaveAttribute('aria-current', 'page');
    await expectNoAxeViolations(container);
  });

  it('searches by name or email', async () => {
    const user = userEvent.setup();
    renderBooks();
    await screen.findByRole('group', { name: 'Ada' });

    await user.type(screen.getByRole('searchbox', { name: 'Search people' }), 'bob@');
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Ada' })).not.toBeInTheDocument());
    expect(screen.getByRole('group', { name: 'Bob' })).toBeInTheDocument();

    await user.type(screen.getByRole('searchbox', { name: 'Search people' }), 'nobody');
    expect(await screen.findByText('No user found')).toBeInTheDocument();
  });

  it('loads the books once, not with every search', async () => {
    const user = userEvent.setup();
    const onQuery = vi.fn(() => ({}));
    renderBooks({ onQuery });
    await screen.findByRole('group', { name: 'Ada' });

    await user.type(screen.getByRole('searchbox', { name: 'Search people' }), 'bob@');
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Ada' })).not.toBeInTheDocument());

    expect(onQuery).toHaveBeenCalledWith('bookOwnerListQuery', expect.objectContaining({ search: 'bob@' }));
    expect(onQuery).toHaveBeenCalledWith('bookOwnerListBooksQuery', { locale: 'en' });
    const names = (onQuery.mock.calls as unknown as [string][]).map(([name]) => name);
    expect(names.filter((name) => name === 'bookOwnerListBooksQuery')).toHaveLength(1);
  });

  it('assigns a book', async () => {
    const user = userEvent.setup();
    const onMutation = vi.fn(() => ({
      assignBook: { bookOwner: { ...bob, bookIds: ['dnd-2024:mm-2024'] }, errors: null },
    }));
    renderBooks({ onMutation });

    const row = await screen.findByRole('group', { name: 'Bob' });
    await user.click(within(row).getByRole('switch', { name: 'Monster Manual' }));

    await waitFor(() => expect(within(row).getByRole('switch', { name: 'Monster Manual' })).toBeChecked());
    expect(onMutation).toHaveBeenCalledWith('useAssignBookMutation', { userId: 'owner-2', bookId: 'dnd-2024:mm-2024' });
  });

  it('revokes at once and assigns again on undo', async () => {
    const user = userEvent.setup();
    const onMutation = vi.fn((name: string) =>
      name === 'useRevokeBookMutation'
        ? { revokeBook: { bookOwner: { ...ada, bookIds: [] }, errors: null } }
        : { assignBook: { bookOwner: ada, errors: null } },
    );
    renderBooks({ onMutation });

    const row = await screen.findByRole('group', { name: 'Ada' });
    const handbook = within(row).getByRole('switch', { name: "Player's Handbook" });
    await user.click(handbook);
    await waitFor(() => expect(handbook).not.toBeChecked());

    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(handbook).toBeChecked());
    expect(onMutation).toHaveBeenLastCalledWith('useAssignBookMutation', {
      userId: 'owner-1',
      bookId: 'dnd-2024:phb-2024',
    });
  });

  it('sends nothing for a second switch of the same person while a change is running', async () => {
    const user = userEvent.setup();
    const assigned = deferred<Record<string, unknown>>();
    const onMutation = vi.fn(() => assigned.promise);
    renderBooks({ onMutation });

    const row = await screen.findByRole('group', { name: 'Bob' });
    const handbook = within(row).getByRole('switch', { name: "Player's Handbook" });
    const manual = within(row).getByRole('switch', { name: 'Monster Manual' });
    await user.click(handbook);
    await waitFor(() => expect(manual).toHaveAttribute('aria-busy', 'true'));
    await user.click(manual);

    assigned.resolve({ assignBook: { bookOwner: { ...bob, bookIds: ['dnd-2024:phb-2024'] }, errors: null } });
    await waitFor(() => expect(handbook).toBeChecked());
    await waitFor(() => expect(manual).toHaveAttribute('aria-busy', 'false'));
    expect(manual).not.toBeChecked();
    expect(onMutation).toHaveBeenCalledTimes(1);
  });

  it('runs an undo after the change that is still running', async () => {
    const user = userEvent.setup();
    const manualAssigned = deferred<Record<string, unknown>>();
    const both = ['dnd-2024:mm-2024', 'dnd-2024:phb-2024'];
    const onMutation = vi.fn((name: string, { bookId }: Record<string, unknown>) => {
      if (name === 'useRevokeBookMutation') {
        return { revokeBook: { bookOwner: { ...ada, bookIds: [] }, errors: null } };
      }

      return bookId === 'dnd-2024:mm-2024'
        ? manualAssigned.promise
        : { assignBook: { bookOwner: { ...ada, bookIds: both }, errors: null } };
    });
    renderBooks({ onMutation });

    const row = await screen.findByRole('group', { name: 'Ada' });
    const handbook = within(row).getByRole('switch', { name: "Player's Handbook" });
    const manual = within(row).getByRole('switch', { name: 'Monster Manual' });
    await user.click(handbook);
    const undo = await screen.findByRole('button', { name: 'Undo' });
    await waitFor(() => expect(manual).toHaveAttribute('aria-busy', 'false'));
    await user.click(manual);
    await waitFor(() => expect(onMutation).toHaveBeenCalledTimes(2));
    await user.click(undo);
    expect(onMutation).toHaveBeenCalledTimes(2);

    manualAssigned.resolve({
      assignBook: { bookOwner: { ...ada, bookIds: ['dnd-2024:mm-2024'] }, errors: null },
    });
    await waitFor(() => expect(handbook).toBeChecked());
    expect(manual).toBeChecked();
    expect(onMutation).toHaveBeenCalledTimes(3);
  });

  it('still shows an assigned book without a content pack, so that it can be revoked', async () => {
    renderBooks({ bookOwners: [bookOwnerFixture({ bookIds: ['dnd-2024:gone'] })] });

    expect(await screen.findByRole('switch', { name: 'dnd-2024:gone' })).toBeChecked();
  });

  it('says when no book is imported', async () => {
    renderBooks({ books: [] });

    expect(await screen.findByText('No book imported')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Ada' })).toBeInTheDocument();
  });

  it('opens from the former place in the settings', async () => {
    const { router } = renderApp({
      path: '/settings/books',
      fetchGraphQL: createFixtureApi({ isAdministrator: true, bookOwners: [ada] }),
    });

    expect(await screen.findByRole('group', { name: 'Ada' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/admin/users');
  });

  it('loads more people', async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: 25 }, (_, index) =>
      bookOwnerFixture({ id: `owner-${index}`, displayName: `Person ${index}` }),
    );
    renderBooks({ bookOwners: many });

    expect(await screen.findByText('20 of 25 users')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Load more' }));

    expect(await screen.findByRole('group', { name: 'Person 24' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
  });

  const crowd = Array.from({ length: 70 }, (_, index) =>
    bookOwnerFixture({ id: `owner-${index}`, displayName: `Player ${index}`, email: `player-${index}@example.com` }),
  );

  it('restores the search and the loaded pages from the URL', async () => {
    const onQuery = vi.fn(() => ({}));
    renderBooks({ bookOwners: [ada, ...crowd], onQuery }, '?q=player&page=3');

    expect(await screen.findByRole('group', { name: 'Player 59' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Player 60' })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Ada' })).not.toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search people' })).toHaveValue('player');
    const names = (onQuery.mock.calls as unknown as [string][]).map(([name]) => name);
    expect(names.filter((name) => name === 'bookOwnerListPaginationQuery')).toHaveLength(1);
  });

  it('writes the loaded pages into the URL and drops them with a new search', async () => {
    const user = userEvent.setup();
    const { router } = renderBooks({ bookOwners: crowd });

    await user.click(await screen.findByRole('button', { name: 'Load more' }));
    expect(await screen.findByRole('group', { name: 'Player 39' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?page=2');

    await user.type(screen.getByRole('searchbox', { name: 'Search people' }), 'player 6');
    await waitFor(() => expect(router.state.location.search).toBe('?q=player+6'));
  });

  it('stops catching up when the server does not answer', async () => {
    const onQuery = vi.fn((name: string) => {
      if (name === 'bookOwnerListPaginationQuery') {
        throw new Error('offline');
      }
      return {};
    });
    renderBooks({ bookOwners: crowd, onQuery }, '?page=3');

    expect(await screen.findByRole('group', { name: 'Player 19' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Load more' })).toBeEnabled());
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(onQuery.mock.calls.filter(([name]) => name === 'bookOwnerListPaginationQuery')).toHaveLength(1);
  });
});
