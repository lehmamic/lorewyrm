import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@dm-tool/design-system/testing';

import {
  campaignFixture,
  createFixtureApi,
  invitationFixture,
  sessionFixture,
  worldFixture,
} from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';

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
});
