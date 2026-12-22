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
  { hasImportedBooks = true, isAdministrator = false } = {},
) {
  renderApp({
    path: '/campaigns/campaign-1/settings',
    fetchGraphQL: createFixtureApi({
      campaigns: [campaignFixture({ books, hasImportedBooks })],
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
});
