import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { campaignFixture, createFixtureApi, invitationFixture } from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';

describe('InvitationPage', () => {
  it('accepts an invitation and opens the campaign', async () => {
    const user = userEvent.setup();
    const onMutation = vi.fn(() => ({ acceptInvitation: { invitation: invitationFixture(), errors: null } }));
    const { container, router } = renderApp({
      path: '/invitations/token-1',
      fetchGraphQL: createFixtureApi({
        campaigns: [campaignFixture({ viewerRole: 'PLAYER' })],
        invitations: [invitationFixture()],
        onMutation,
      }),
    });

    expect(await screen.findByText('Hanna invites you to play in this campaign.')).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('button', { name: 'Accept the invitation to The Sunken Crown' }));

    expect(onMutation).toHaveBeenCalledExactlyOnceWith('useAcceptInvitationMutation', { token: 'token-1' });
    await waitFor(() => expect(router.state.location.pathname).toBe('/campaigns/campaign-1'));
  });

  it('declines an invitation and goes to the dashboard', async () => {
    const user = userEvent.setup();
    const onMutation = vi.fn(() => ({ declineInvitation: { token: 'token-1', errors: null } }));
    const { router } = renderApp({
      path: '/invitations/token-1',
      fetchGraphQL: createFixtureApi({ invitations: [invitationFixture()], onMutation }),
    });

    await user.click(await screen.findByRole('button', { name: 'Decline the invitation to The Sunken Crown' }));

    expect(onMutation).toHaveBeenCalledExactlyOnceWith('useDeclineInvitationMutation', { token: 'token-1' });
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('links a member to the world instead of asking again', async () => {
    renderApp({
      path: '/invitations/token-1',
      fetchGraphQL: createFixtureApi({
        invitations: [
          invitationFixture({
            kind: 'WORLD',
            campaignId: null,
            worldId: 'world-1',
            targetName: 'Aerthos',
            role: null,
            viewerIsMember: true,
          }),
        ],
      }),
    });

    expect(await screen.findByRole('link', { name: 'Open world' })).toHaveAttribute('href', '/worlds/world-1');
    expect(screen.queryByRole('button', { name: /Accept/ })).not.toBeInTheDocument();
  });

  it('explains an invitation that is not open any more', async () => {
    renderApp({ path: '/invitations/unknown' });

    expect(await screen.findByText('This invitation is no longer open')).toBeInTheDocument();
  });
});
