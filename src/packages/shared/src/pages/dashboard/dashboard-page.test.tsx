import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import {
  campaignFixture,
  createFixtureApi,
  invitationFixture,
  newSessionLogFixture,
  sessionFixture,
  worldFixture,
} from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';
import { createTestPlatform, testStudioDownloadUrl } from '../../test/test-platform';

describe('DashboardPage', () => {
  it('invites to start the first campaign when there is nothing yet', async () => {
    renderApp({ path: '/' });

    expect(await screen.findByText('Start your first campaign')).toBeInTheDocument();
  });

  it('shows the campaigns I lead and play in and my worlds', async () => {
    const { container } = renderApp({
      path: '/',
      fetchGraphQL: createFixtureApi({
        worlds: [worldFixture()],
        campaigns: [
          campaignFixture(),
          campaignFixture({ id: 'campaign-2', name: 'Shadows of Sharn', viewerRole: 'PLAYER' }),
        ],
      }),
    });

    const leading = await screen.findByRole('region', { name: 'I lead' });
    expect(within(leading).getByRole('link', { name: /The Sunken Crown/ })).toHaveAttribute(
      'href',
      '/campaigns/campaign-1',
    );
    expect(within(screen.getByRole('region', { name: 'I play in' })).getByText('Shadows of Sharn')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Worlds' })).getByText('Aerthos')).toBeInTheDocument();
    expect(screen.getByText('No sessions planned yet')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual([
      'Upcoming sessions',
      'Worlds',
      'I lead',
      'I play in',
    ]);

    await expectNoAxeViolations(container);
  });

  it('shows the next sessions of all campaigns', async () => {
    renderApp({
      path: '/',
      fetchGraphQL: createFixtureApi({
        campaigns: [
          campaignFixture({
            sessions: [
              sessionFixture({ title: 'The heist', status: 'DATE_POLL' }),
              sessionFixture({ id: 'session-2', title: 'The prologue', status: 'PLAYED', date: '2026-01-02T19:00:00' }),
            ],
          }),
        ],
      }),
    });

    const upcoming = await screen.findByRole('list', { name: 'Upcoming sessions' });
    expect(within(upcoming).getAllByRole('link')).toHaveLength(1);
    expect(within(upcoming).getByRole('link', { name: /The heist.*The Sunken Crown/ })).toHaveAttribute(
      'href',
      '/campaigns/campaign-1/sessions/session-1',
    );
  });

  it('says when there are more new session logs than it shows', async () => {
    renderApp({
      path: '/',
      fetchGraphQL: createFixtureApi({
        campaigns: [campaignFixture()],
        newSessionLogs: Array.from({ length: 6 }, (_, index) => newSessionLogFixture({ logId: `log-${index}` })),
      }),
    });

    const section = await screen.findByRole('region', { name: 'New session logs' });
    expect(within(section).getAllByRole('link')).toHaveLength(5);
    expect(section).toHaveTextContent('Only the newest 5 are shown.');
  });

  it('lists the new session logs of others and links each to its entry', async () => {
    const { container } = renderApp({
      path: '/',
      fetchGraphQL: createFixtureApi({
        campaigns: [campaignFixture()],
        newSessionLogs: [
          newSessionLogFixture({ character: { __typename: 'SessionLogCharacter', name: 'Mira' } }),
          newSessionLogFixture({ logId: 'log-2', kind: 'GAME_MASTER', text: '' }),
        ],
      }),
    });

    const section = await screen.findByRole('region', { name: 'New session logs' });
    const [diary, log] = within(section).getAllByRole('link');
    expect(diary).toHaveAccessibleName(/^Diary of Mira Mira Stone · .+2026.*Session 1 · The Sunken Crown$/);
    expect(diary).toHaveAccessibleDescription('The bridge fell.');
    expect(diary).toHaveAttribute('href', '/campaigns/campaign-1/sessions/session-1?log=log-1');
    expect(log).toHaveAccessibleName(/^Game master log/);
    expect(log).not.toHaveAccessibleDescription();
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual([
      'Upcoming sessions',
      'New session logs',
      'Worlds',
      'I lead',
    ]);

    await expectNoAxeViolations(container);
  });

  it('shows open invitations also without any campaign and removes a declined one', async () => {
    const user = userEvent.setup();
    const onMutation = vi.fn(() => ({ declineInvitation: { token: 'token-1', errors: null } }));
    const { container } = renderApp({
      path: '/',
      fetchGraphQL: createFixtureApi({ invitations: [invitationFixture()], onMutation }),
    });

    const invitations = await screen.findByRole('region', { name: 'Invitations' });
    expect(within(invitations).getByText('The Sunken Crown')).toBeInTheDocument();
    expect(screen.getByText('Start your first campaign')).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(within(invitations).getByRole('button', { name: 'Decline the invitation to The Sunken Crown' }));

    await waitFor(() => expect(screen.queryByRole('region', { name: 'Invitations' })).not.toBeInTheDocument());
  });

  describe('banner of the Studio', () => {
    const bannerName = 'Lorewyrm Studio for Mac';

    function openDashboard(studioDownloadUrl: string | null) {
      const onMutation = vi.fn();
      const result = renderApp({
        path: '/',
        platform: { ...createTestPlatform(), studioDownloadUrl },
        fetchGraphQL: createFixtureApi({ onMutation }),
        syncPreferences: true,
      });
      return { ...result, onMutation };
    }

    const expectDismissed = async (onMutation: ReturnType<typeof vi.fn>) => {
      expect(screen.queryByRole('region', { name: bannerName })).not.toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
      await waitFor(() =>
        expect(onMutation).toHaveBeenCalledWith('useUpdateMyPreferencesMutation', {
          input: { studioHintDismissed: true },
        }),
      );
    };

    it('offers the download and goes away for good when it is closed', async () => {
      const { container, onMutation } = openDashboard(testStudioDownloadUrl);

      const banner = await screen.findByRole('region', { name: bannerName });
      expect(within(banner).getByRole('link', { name: 'Download for Mac' })).toHaveAttribute(
        'href',
        testStudioDownloadUrl,
      );
      await screen.findByText('Start your first campaign');
      await expectNoAxeViolations(container);

      await userEvent.click(within(banner).getByRole('button', { name: 'Close' }));

      await expectDismissed(onMutation);
    });

    it('goes away for good after a download', async () => {
      const { onMutation } = openDashboard(testStudioDownloadUrl);

      await userEvent.click(await screen.findByRole('link', { name: 'Download for Mac' }));

      await expectDismissed(onMutation);
    });

    it('is missing where there is no download', async () => {
      openDashboard(null);
      await screen.findByText('Start your first campaign');

      expect(screen.queryByRole('region', { name: bannerName })).not.toBeInTheDocument();
    });
  });
});
