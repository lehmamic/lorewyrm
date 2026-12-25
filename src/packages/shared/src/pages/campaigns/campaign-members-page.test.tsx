import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import {
  campaignFixture,
  type CharacterFixture,
  characterFixture,
  createFixtureApi,
  memberFixture,
  membershipFixture,
  ownerFixture,
} from '../../test/api-fixtures';
import { answering, unexpectedAnswer } from '../../test/failed-answers';
import { renderApp } from '../../test/render-app';

const gameMaster = memberFixture();
const player = memberFixture({
  userId: 'user-2',
  displayName: 'Bram',
  email: 'bram@example.com',
  role: 'PLAYER',
  isViewer: false,
});
const cleo = { invitationId: 'invitation-1', token: 'token-1', email: 'cleo@example.com' };

type Membership = Parameters<typeof membershipFixture>[1];

function renderMembers(
  membership: Membership,
  answers: Membership[] = [],
  errors: { message: string }[] | null = null,
  characters: CharacterFixture[] = [],
  failing: Parameters<typeof answering>[1] = {},
) {
  const campaign = campaignFixture({ membership: membershipFixture('Campaign', membership), characters });
  const remaining = [...answers];
  const onMutation = vi.fn((name: string) => {
    const field = name.replace(
      /^use(.)(.*)Mutation$/,
      (_match, first: string, rest: string) => first.toLowerCase() + rest,
    );
    const next = remaining.shift() ?? membership;

    return {
      [field]: {
        campaign: errors ? null : { ...campaign, membership: membershipFixture('Campaign', next) },
        errors:
          errors?.map((error) => ({ __typename: 'ValidationError', __isError: 'ValidationError', ...error })) ?? null,
      },
    };
  });
  const app = renderApp({
    path: '/campaigns/campaign-1/members',
    fetchGraphQL: answering(
      createFixtureApi({
        campaigns: [campaign],
        knownPeople: [
          { userId: 'user-2', displayName: 'Bram' },
          { userId: 'user-3', displayName: 'Dora' },
        ],
        onMutation,
      }),
      failing,
    ),
  });

  return { ...app, onMutation };
}

describe('CampaignMembersPage', () => {
  it('shows members and open invitations to the game master', async () => {
    const { container } = renderMembers({ members: [gameMaster, player], invitations: [cleo] });

    const members = await screen.findByRole('list', { name: 'Members' });
    const [own, other] = within(members).getAllByRole('listitem');
    expect(own).toHaveTextContent('You');
    expect(within(own).queryByRole('combobox')).not.toBeInTheDocument();
    expect(within(own).queryByRole('button')).not.toBeInTheDocument();
    expect(other).toHaveTextContent('bram@example.com');
    expect(other).toHaveTextContent('Accepted');

    const open = screen.getByRole('list', { name: 'Open invitations' });
    expect(open).toHaveTextContent('cleo@example.com');
    expect(open).toHaveTextContent('Open');

    const modes = screen.getByRole('navigation', { name: 'Campaign modes' });
    expect(within(modes).getByRole('link', { name: 'Members' })).toHaveAttribute('aria-current', 'page');
    expect(within(modes).getByRole('link', { name: 'Overview' })).not.toHaveAttribute('aria-current');

    await expectNoAxeViolations(container);
  });

  it('shows a player only names and roles', async () => {
    renderMembers({
      members: [memberFixture({ email: null, isViewer: false }), { ...player, email: null, isViewer: true }],
      viewerCanManage: false,
    });

    const members = await screen.findByRole('list', { name: 'Members' });
    expect(members).toHaveTextContent('GM');
    expect(within(members).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Invite' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Open invitations' })).not.toBeInTheDocument();
  });

  it('invites a typed email as game master and copies the link', async () => {
    const user = userEvent.setup();
    const { onMutation, platform } = renderMembers({ members: [gameMaster] }, [
      { members: [gameMaster], invitations: [cleo] },
    ]);

    await user.click(await screen.findByRole('button', { name: 'Name or email' }));
    await user.type(screen.getByPlaceholderText('Type a name or an email'), 'cleo@example.com');
    await user.click(screen.getByRole('option', { name: 'Invite cleo@example.com' }));
    await user.click(screen.getByRole('combobox', { name: 'Role' }));
    await user.click(screen.getByRole('option', { name: 'Game master' }));
    await user.click(screen.getByRole('button', { name: 'Invite' }));

    expect(onMutation).toHaveBeenCalledWith('useInviteToCampaignMutation', {
      id: 'campaign-1',
      invitee: { email: 'cleo@example.com' },
      role: 'GAME_MASTER',
      locale: 'en',
    });
    expect(await screen.findByText(/The link goes out by email/)).toBeInTheDocument();

    await user.click(await screen.findByRole('button', { name: 'Copy link for cleo@example.com' }));
    expect(platform.links.copy).toHaveBeenCalledWith('/invitations/token-1');
    expect(await screen.findByText('Invitation link copied')).toBeInTheDocument();
  });

  it('offers known people who are not members yet', async () => {
    const user = userEvent.setup();
    const { onMutation } = renderMembers({ members: [gameMaster, player] });

    await user.click(await screen.findByRole('button', { name: 'Name or email' }));
    expect(screen.queryByRole('option', { name: 'Bram' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('option', { name: 'Dora' }));
    await user.click(screen.getByRole('button', { name: 'Invite' }));

    expect(onMutation).toHaveBeenCalledWith('useInviteToCampaignMutation', {
      id: 'campaign-1',
      invitee: { userId: 'user-3' },
      role: 'PLAYER',
      locale: 'en',
    });
    expect(await screen.findByText('Copy the link of the invitation and send it.')).toBeInTheDocument();
  });

  it('shows why an invitation was refused at the field', async () => {
    const user = userEvent.setup();
    renderMembers({ members: [gameMaster] }, [], [{ message: 'Already invited.' }]);

    await user.click(await screen.findByRole('button', { name: 'Name or email' }));
    await user.type(screen.getByPlaceholderText('Type a name or an email'), 'Cleo');
    await user.click(screen.getByRole('option', { name: 'Invite Cleo' }));
    await user.click(screen.getByRole('button', { name: 'Invite' }));

    expect(await screen.findByText('Already invited.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Name or email' })).toHaveTextContent('Cleo');
  });

  it('shows a general sentence at the field when the invitation fails unexpectedly', async () => {
    const user = userEvent.setup();
    renderMembers({ members: [gameMaster] }, [], null, [], { useInviteToCampaignMutation: unexpectedAnswer });

    await user.click(await screen.findByRole('button', { name: 'Name or email' }));
    await user.type(screen.getByPlaceholderText('Type a name or an email'), 'Cleo');
    await user.click(screen.getByRole('option', { name: 'Invite Cleo' }));
    await user.click(screen.getByRole('button', { name: 'Invite' }));

    expect(await screen.findByText('Something went wrong. Check your connection and try again.')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/No data returned|Unexpected Execution Error/);
  });

  it('changes a role and takes it back', async () => {
    const user = userEvent.setup();
    const { onMutation } = renderMembers({ members: [gameMaster, player] }, [
      { members: [gameMaster, { ...player, role: 'GAME_MASTER' }] },
    ]);

    await user.click(await screen.findByRole('combobox', { name: 'Role of Bram' }));
    await user.click(screen.getByRole('option', { name: 'Game master' }));
    await user.click(await screen.findByRole('button', { name: /Undo/ }));

    expect(onMutation.mock.calls).toEqual([
      ['useChangeCampaignMemberRoleMutation', { id: 'campaign-1', userId: 'user-2', role: 'GAME_MASTER' }],
      ['useChangeCampaignMemberRoleMutation', { id: 'campaign-1', userId: 'user-2', role: 'PLAYER' }],
    ]);
  });

  it('removes a member at once and restores them on undo', async () => {
    const user = userEvent.setup();
    const { onMutation } = renderMembers({ members: [gameMaster, player] }, [{ members: [gameMaster] }]);

    await user.click(await screen.findByRole('button', { name: 'Remove Bram' }));
    expect(await screen.findByText('Removed Bram')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove Bram' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Undo/ }));
    expect(await screen.findByRole('button', { name: 'Remove Bram' })).toBeInTheDocument();
    expect(onMutation).toHaveBeenLastCalledWith('useRestoreCampaignMemberMutation', {
      id: 'campaign-1',
      userId: 'user-2',
    });
  });

  it('withdraws an invitation at once and restores it on undo', async () => {
    const user = userEvent.setup();
    const { onMutation } = renderMembers({ members: [gameMaster], invitations: [cleo] }, [{ members: [gameMaster] }]);

    await user.click(await screen.findByRole('button', { name: 'Withdraw the invitation for cleo@example.com' }));
    expect(await screen.findByText('No open invitations')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Undo/ }));
    expect(await screen.findByRole('list', { name: 'Open invitations' })).toBeInTheDocument();
    expect(onMutation).toHaveBeenLastCalledWith('useRestoreCampaignInvitationMutation', {
      id: 'campaign-1',
      invitationId: 'invitation-1',
    });
  });

  it('shows not found to someone who is not a member', async () => {
    renderApp({ path: '/campaigns/missing/members' });

    expect(await screen.findByRole('heading', { level: 1, name: 'Not found' })).toBeInTheDocument();
  });

  const aria = characterFixture({ name: 'Aria', status: 'ACTIVE', owner: ownerFixture('user-2', 'Bram') });
  const bo = characterFixture({ id: 'character-2', name: 'Bo', status: 'ACTIVE', owner: ownerFixture() });
  const gone = characterFixture({
    id: 'character-3',
    name: 'Cy',
    status: 'DEAD',
    owner: ownerFixture('user-2', 'Bram'),
  });

  it('shows the game master the current characters under their players', async () => {
    renderMembers({ members: [gameMaster, player] }, [], null, [aria, bo, gone]);

    const [own, other] = within(await screen.findByRole('list', { name: 'Members' }))
      .getAllByRole('listitem')
      .filter((item) => item.parentElement?.getAttribute('aria-label') === 'Members');
    expect(within(own!).getByRole('link', { name: 'Bo' })).toHaveAttribute(
      'href',
      '/campaigns/campaign-1/characters/character-2',
    );
    const characters = within(other!).getByRole('list', { name: 'Characters of Bram' });
    expect(within(characters).getAllByRole('link')).toHaveLength(1);
    expect(characters).toHaveTextContent('AR');
    expect(within(characters).getByRole('link', { name: 'Aria' })).toBeInTheDocument();
  });

  it('shows a player only the characters the server lets them see', async () => {
    const me = memberFixture({ userId: 'user-2', displayName: 'Bram', role: 'PLAYER' });
    renderMembers({ members: [memberFixture({ isViewer: false }), me], viewerCanManage: false }, [], null, [aria]);

    expect(await screen.findByRole('list', { name: 'Characters of Bram' })).toHaveTextContent('Aria');
    expect(screen.queryByRole('list', { name: 'Characters of Mira Stone' })).not.toBeInTheDocument();
  });
});
