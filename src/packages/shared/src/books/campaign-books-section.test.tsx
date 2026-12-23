import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { campaignBookFixture, campaignFixture, createFixtureApi, type FixtureApiOptions } from '../test/api-fixtures';
import { deferred } from '../test/deferred';
import { renderApp } from '../test/render-app';

type Book = ReturnType<typeof campaignBookFixture>;

function renderSettings(
  books: Book[],
  onMutation?: FixtureApiOptions['onMutation'],
  {
    hasImportedBooks = true,
    isAdministrator = false,
    ...campaign
  }: { hasImportedBooks?: boolean; isAdministrator?: boolean; hasBookOrder?: boolean; bookConflicts?: unknown[] } = {},
) {
  renderApp({
    path: '/campaigns/campaign-1/settings',
    fetchGraphQL: createFixtureApi({
      campaigns: [campaignFixture({ books, hasImportedBooks, ...campaign })],
      onMutation,
      isAdministrator,
    }),
  });

  return screen.findByRole('region', { name: 'Books' });
}

describe('CampaignBooksSection', () => {
  it.each([
    [false, 'useUnlockCampaignBookMutation', 'unlockCampaignBook'],
    [true, 'useLockCampaignBookMutation', 'lockCampaignBook'],
  ])('switches an assigned book (open: %s)', async (isOpen, mutation, field) => {
    const user = userEvent.setup();
    const onMutation = vi.fn(() => ({
      [field]: {
        campaign: campaignFixture({ books: [campaignBookFixture({ isOpen: !isOpen, unlockedByViewer: !isOpen })] }),
        errors: null,
      },
    }));
    const section = await renderSettings([campaignBookFixture({ isOpen, unlockedByViewer: isOpen })], onMutation);

    const toggle = await within(section).findByRole('switch', { name: "Player's Handbook" });
    expect(toggle).toHaveAttribute('aria-checked', String(isOpen));
    await user.click(toggle);

    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', String(!isOpen)));
    expect(onMutation).toHaveBeenCalledWith(mutation, {
      campaignId: 'campaign-1',
      bookId: 'dnd-2024:phb-2024',
      locale: 'en',
    });
    await expectNoAxeViolations(section);
  });

  it('sends nothing for a second switch while a change is running', async () => {
    const user = userEvent.setup();
    const handbook = campaignBookFixture();
    const manual = campaignBookFixture({ id: 'campaign-book-2', bookId: 'dnd-2024:mm-2024', name: 'Monster Manual' });
    const unlocked = deferred<Record<string, unknown>>();
    const onMutation = vi.fn(() => unlocked.promise);
    const section = await renderSettings([handbook, manual], onMutation);

    const first = await within(section).findByRole('switch', { name: "Player's Handbook" });
    const second = within(section).getByRole('switch', { name: 'Monster Manual' });
    await user.click(first);
    await waitFor(() => expect(second).toHaveAttribute('aria-busy', 'true'));
    await user.click(second);

    unlocked.resolve({
      unlockCampaignBook: {
        campaign: campaignFixture({ books: [{ ...handbook, isOpen: true, unlockedByViewer: true }, manual] }),
        errors: null,
      },
    });
    await waitFor(() => expect(first).toBeChecked());
    await waitFor(() => expect(second).toHaveAttribute('aria-busy', 'false'));
    expect(second).not.toBeChecked();
    expect(onMutation).toHaveBeenCalledTimes(1);
  });

  it('shows a book of another game master read-only', async () => {
    const section = await renderSettings([campaignBookFixture({ isOpen: true, viewerCanUnlock: false })]);

    expect(await within(section).findByText('Unlocked by another game master.')).toBeInTheDocument();
    expect(within(section).queryByRole('switch')).not.toBeInTheDocument();
  });

  it('says that only administrators assign books', async () => {
    const section = await renderSettings([]);

    expect(await within(section).findByText('No books assigned to you')).toBeInTheDocument();
    expect(within(section).getAllByText(/Only administrators assign books/)).not.toHaveLength(0);
  });

  it('says when the server has no book for the rule system', async () => {
    const section = await renderSettings([], undefined, { hasImportedBooks: false });

    expect(await within(section).findByText('No book for this rule system')).toBeInTheDocument();
  });

  it('tells an administrator that every book can be unlocked', async () => {
    const section = await renderSettings([campaignBookFixture()], undefined, { isAdministrator: true });

    expect(await within(section).findByText(/you can unlock every book/)).toBeInTheDocument();
  });

  describe('with several unlocked books', () => {
    const openBook = (source: string, name: string, overrides = {}) =>
      campaignBookFixture({
        id: `campaign-1:dnd-2024:${source}`,
        bookId: `dnd-2024:${source}`,
        name,
        isOpen: true,
        unlockedByViewer: true,
        ...overrides,
      });
    const almanac = openBook('almanac', 'Almanac', { published: '2025-03' });
    const handbook = openBook('handbook', 'Handbook', { published: '2024-09-17' });
    const atlas = openBook('atlas', 'Atlas', { isOpen: false, unlockedByViewer: false });
    const orderAnswer = (books: Book[], hasBookOrder: boolean) => ({
      orderCampaignBooks: { campaign: campaignFixture({ books, hasBookOrder }), errors: null },
    });
    const orderedNames = (section: HTMLElement) =>
      within(within(section).getByRole('list', { name: 'Unlocked books' }))
        .getAllByRole('switch')
        .map((toggle) => document.getElementById(toggle.getAttribute('aria-labelledby')!)?.textContent);

    it('orders the unlocked books and keeps the locked one out of the list', async () => {
      const user = userEvent.setup();
      const onMutation = vi.fn(() => orderAnswer([handbook, almanac, atlas], true));
      const section = await renderSettings([almanac, handbook, atlas], onMutation);

      await user.click(await within(section).findByRole('button', { name: 'Move Handbook up' }));

      expect(orderedNames(section)).toEqual(['Handbook', 'Almanac']);
      expect(within(section).getByText('Handbook moved to position 1 of 2')).toBeInTheDocument();
      expect(await within(section).findByRole('button', { name: 'Order by date' })).toBeInTheDocument();
      expect(orderedNames(section)).toEqual(['Handbook', 'Almanac']);
      expect(onMutation).toHaveBeenCalledExactlyOnceWith('useOrderCampaignBooksMutation', {
        campaignId: 'campaign-1',
        bookIds: ['dnd-2024:handbook', 'dnd-2024:almanac'],
        locale: 'en',
      });
      expect(within(section).getByText('Published March 2025')).toBeInTheDocument();
      await expectNoAxeViolations(section);
    });

    it('shows the saved order again when the server refuses the new one', async () => {
      const user = userEvent.setup();
      const section = await renderSettings([almanac, handbook], () => ({
        orderCampaignBooks: {
          campaign: null,
          errors: [{ __typename: 'ValidationError', __isError: 'ValidationError', message: 'Not possible.' }],
        },
      }));

      await user.click(await within(section).findByRole('button', { name: 'Move Handbook up' }));

      expect(await screen.findByText('Not possible.')).toBeInTheDocument();
      await waitFor(() => expect(orderedNames(section)).toEqual(['Almanac', 'Handbook']));
    });

    it('goes back to the order by date and offers undo', async () => {
      const user = userEvent.setup();
      const onMutation = vi
        .fn<NonNullable<FixtureApiOptions['onMutation']>>()
        .mockReturnValueOnce(orderAnswer([almanac, handbook], false))
        .mockReturnValueOnce(orderAnswer([handbook, almanac], true));
      const section = await renderSettings([handbook, almanac], onMutation, { hasBookOrder: true });

      await user.click(await within(section).findByRole('button', { name: 'Order by date' }));
      await waitFor(() => expect(orderedNames(section)).toEqual(['Almanac', 'Handbook']));
      expect(within(section).queryByRole('button', { name: 'Order by date' })).not.toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Undo' }));

      await waitFor(() => expect(orderedNames(section)).toEqual(['Handbook', 'Almanac']));
      expect(onMutation.mock.calls.map(([, variables]) => variables.bookIds)).toEqual([
        [],
        ['dnd-2024:handbook', 'dnd-2024:almanac'],
      ]);
    });

    describe('while another change is running', () => {
      const openAtlas = { ...atlas, isOpen: true, unlockedByViewer: true };
      const lockAnswer = (books: Book[], hasBookOrder: boolean) => ({
        lockCampaignBook: { campaign: campaignFixture({ books, hasBookOrder }), errors: null },
      });
      const sent = (onMutation: ReturnType<typeof vi.fn<NonNullable<FixtureApiOptions['onMutation']>>>) =>
        onMutation.mock.calls.map(([name, variables]) => [name, variables.bookIds ?? variables.bookId]);

      it('leaves a book out of the undone order that was locked meanwhile', async () => {
        const user = userEvent.setup();
        const onMutation = vi
          .fn<NonNullable<FixtureApiOptions['onMutation']>>()
          .mockReturnValueOnce(orderAnswer([almanac, handbook, openAtlas], false))
          .mockReturnValueOnce(lockAnswer([almanac, handbook, atlas], false))
          .mockReturnValueOnce(orderAnswer([handbook, almanac, atlas], true));
        const section = await renderSettings([openAtlas, handbook, almanac], onMutation, { hasBookOrder: true });

        await user.click(await within(section).findByRole('button', { name: 'Order by date' }));
        await waitFor(() => expect(orderedNames(section)).toEqual(['Almanac', 'Handbook', 'Atlas']));
        await user.click(within(section).getByRole('switch', { name: 'Atlas' }));
        await waitFor(() => expect(orderedNames(section)).toEqual(['Almanac', 'Handbook']));
        await user.click(screen.getByRole('button', { name: 'Undo' }));

        await waitFor(() => expect(orderedNames(section)).toEqual(['Handbook', 'Almanac']));
        expect(sent(onMutation)).toEqual([
          ['useOrderCampaignBooksMutation', []],
          ['useLockCampaignBookMutation', 'dnd-2024:atlas'],
          ['useOrderCampaignBooksMutation', ['dnd-2024:handbook', 'dnd-2024:almanac']],
        ]);
      });

      it('leaves a book out of a move that is still being locked', async () => {
        const user = userEvent.setup();
        const locked = deferred<Record<string, unknown>>();
        const onMutation = vi
          .fn<NonNullable<FixtureApiOptions['onMutation']>>()
          .mockReturnValueOnce(locked.promise)
          .mockReturnValueOnce(orderAnswer([handbook, almanac, atlas], true));
        const section = await renderSettings([almanac, handbook, openAtlas], onMutation);

        await user.click(await within(section).findByRole('switch', { name: 'Atlas' }));
        await user.click(within(section).getByRole('button', { name: 'Move Handbook up' }));
        expect(onMutation).toHaveBeenCalledTimes(1);
        locked.resolve(lockAnswer([almanac, handbook, atlas], false));

        await waitFor(() => expect(onMutation).toHaveBeenCalledTimes(2));
        expect(sent(onMutation)).toEqual([
          ['useLockCampaignBookMutation', 'dnd-2024:atlas'],
          ['useOrderCampaignBooksMutation', ['dnd-2024:handbook', 'dnd-2024:almanac']],
        ]);
      });

      it('sends an undone order without any unlocked book not at all', async () => {
        const user = userEvent.setup();
        const locked = { isOpen: false, unlockedByViewer: false };
        const onMutation = vi
          .fn<NonNullable<FixtureApiOptions['onMutation']>>()
          .mockReturnValueOnce(orderAnswer([almanac, handbook], false))
          .mockReturnValueOnce(lockAnswer([{ ...almanac, ...locked }, handbook], false))
          .mockReturnValueOnce(
            lockAnswer(
              [
                { ...almanac, ...locked },
                { ...handbook, ...locked },
              ],
              false,
            ),
          );
        const section = await renderSettings([handbook, almanac], onMutation, { hasBookOrder: true });

        await user.click(await within(section).findByRole('button', { name: 'Order by date' }));
        await waitFor(() => expect(orderedNames(section)).toEqual(['Almanac', 'Handbook']));
        await user.click(within(section).getByRole('switch', { name: 'Almanac' }));
        await waitFor(() => expect(within(section).getByRole('switch', { name: 'Almanac' })).not.toBeChecked());
        await user.click(within(section).getByRole('switch', { name: 'Handbook' }));
        await waitFor(() => expect(within(section).getByRole('switch', { name: 'Handbook' })).not.toBeChecked());
        await user.click(screen.getByRole('button', { name: 'Undo' }));

        await waitFor(() =>
          expect(within(section).getByRole('switch', { name: 'Handbook' })).toHaveAttribute('aria-busy', 'false'),
        );
        expect(onMutation).toHaveBeenCalledTimes(3);
      });

      it('sends one switch after the order that is being saved', async () => {
        const user = userEvent.setup();
        const ordered = deferred<Record<string, unknown>>();
        const onMutation = vi
          .fn<NonNullable<FixtureApiOptions['onMutation']>>()
          .mockReturnValueOnce(ordered.promise)
          .mockReturnValueOnce(lockAnswer([handbook, almanac, atlas], true));
        const section = await renderSettings([almanac, handbook, openAtlas], onMutation);

        await user.click(await within(section).findByRole('button', { name: 'Move Handbook up' }));
        await user.click(within(section).getByRole('switch', { name: 'Atlas' }));
        await user.click(within(section).getByRole('switch', { name: 'Almanac' }));
        expect(onMutation).toHaveBeenCalledTimes(1);
        ordered.resolve(orderAnswer([handbook, almanac, openAtlas], true));

        await waitFor(() => expect(within(section).getByRole('switch', { name: 'Atlas' })).not.toBeChecked());
        await waitFor(() =>
          expect(within(section).getByRole('switch', { name: 'Atlas' })).toHaveAttribute('aria-busy', 'false'),
        );
        expect(sent(onMutation)).toEqual([
          ['useOrderCampaignBooksMutation', ['dnd-2024:handbook', 'dnd-2024:almanac', 'dnd-2024:atlas']],
          ['useLockCampaignBookMutation', 'dnd-2024:atlas'],
        ]);
      });
    });

    it('keeps the focus on the switch of a book that moves into the list', async () => {
      const user = userEvent.setup();
      const section = await renderSettings([almanac, atlas], () => ({
        unlockCampaignBook: {
          campaign: campaignFixture({ books: [almanac, { ...atlas, isOpen: true, unlockedByViewer: true }] }),
          errors: null,
        },
      }));

      await user.click(await within(section).findByRole('switch', { name: 'Atlas' }));

      expect(await within(section).findByRole('list', { name: 'Unlocked books' })).toBeInTheDocument();
      expect(within(section).getByRole('switch', { name: 'Atlas' })).toHaveFocus();
    });

    it('offers no order for a single unlocked book', async () => {
      const section = await renderSettings([almanac, atlas]);

      expect(await within(section).findByRole('switch', { name: 'Almanac' })).toBeInTheDocument();
      expect(within(section).queryByRole('list', { name: 'Unlocked books' })).not.toBeInTheDocument();
      expect(within(section).queryByText(/entry has different rules/)).not.toBeInTheDocument();
    });

    it('names the entries with different rules and links both versions', async () => {
      const user = userEvent.setup();
      const section = await renderSettings([almanac, handbook], undefined, {
        bookConflicts: [
          {
            __typename: 'BookConflict',
            shownBookId: 'dnd-2024:almanac',
            shownBookName: 'Almanac',
            replacedBookId: 'dnd-2024:handbook',
            replacedBookName: 'Handbook',
            entries: [{ __typename: 'ConflictingEntry', entryId: 'dnd-2024:monster:cave-toad', name: 'Cave Toad' }],
          },
        ],
      });

      expect(await within(section).findByText('1 entry has different rules in two books')).toBeInTheDocument();
      await user.click(within(section).getByRole('button', { name: 'Almanac replaces Handbook (1)' }));

      const path = '/campaigns/campaign-1/compendium/entries/dnd-2024%3Amonster%3Acave-toad';
      expect(within(section).getByRole('link', { name: 'Cave Toad in Almanac' })).toHaveAttribute(
        'href',
        `${path}?version=almanac`,
      );
      expect(within(section).getByRole('link', { name: 'Cave Toad in Handbook' })).toHaveAttribute(
        'href',
        `${path}?version=handbook`,
      );
      await expectNoAxeViolations(section);
    });
  });
});
