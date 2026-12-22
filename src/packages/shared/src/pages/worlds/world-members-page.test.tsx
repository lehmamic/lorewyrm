import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { createFixtureApi, memberFixture, membershipFixture, worldFixture } from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';

const owner = memberFixture({ role: 'OWNER' });
const contributor = memberFixture({
  userId: 'user-2',
  displayName: 'Bram',
  email: 'bram@example.com',
  role: 'CONTRIBUTOR',
  isViewer: false,
});

const inherited = memberFixture({
  userId: 'user-3',
  displayName: 'Cleo',
  email: 'cleo@example.com',
  role: 'READER',
  isViewer: false,
  isInherited: true,
  campaigns: [
    { __typename: 'WorldMemberCampaign', campaignId: 'campaign-1', name: 'Shadows of Sharn' },
    { __typename: 'WorldMemberCampaign', campaignId: 'campaign-2', name: 'The Sunken Crown' },
  ],
});

function renderInherited(onMutation: (name: string) => Record<string, unknown> = () => ({}), viewerCanManage = true) {
  const world = worldFixture({
    membership: membershipFixture('World', { members: [owner, contributor, inherited], viewerCanManage }),
  });

  return renderApp({
    path: '/worlds/world-1/members',
    fetchGraphQL: createFixtureApi({ worlds: [world], onMutation }),
  });
}

const answerWith = (...members: (typeof owner)[]) => ({
  world: worldFixture({ membership: membershipFixture('World', { members }) }),
  errors: null,
});

function renderMembers(onMutation: (name: string) => Record<string, unknown> = () => ({}), viewerCanManage = true) {
  const world = worldFixture({
    membership: membershipFixture('World', { members: [owner, contributor], viewerCanManage }),
  });

  return renderApp({
    path: '/worlds/world-1/members',
    fetchGraphQL: createFixtureApi({ worlds: [world], onMutation }),
  });
}

describe('WorldMembersPage', () => {
  it('shows owner and contributors in the members mode', async () => {
    const { container } = renderMembers();

    const members = await screen.findByRole('list', { name: 'Members' });
    const [own, other] = within(members).getAllByRole('listitem');
    expect(own).toHaveTextContent('Owner');
    expect(within(own).queryByRole('button')).not.toBeInTheDocument();
    expect(other).toHaveTextContent('Contributor');
    expect(screen.queryByRole('combobox', { name: 'Role' })).not.toBeInTheDocument();

    const modes = screen.getByRole('navigation', { name: 'World modes' });
    expect(within(modes).getByRole('link', { name: 'Wiki' })).toHaveAttribute('href', '/worlds/world-1/wiki');
    expect(within(modes).getByRole('link', { name: 'Members' })).toHaveAttribute('aria-current', 'page');

    await expectNoAxeViolations(container);
  });

  it('gives a contributor nothing to manage', async () => {
    renderMembers(undefined, false);

    const members = await screen.findByRole('list', { name: 'Members' });
    expect(within(members).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Invite' })).not.toBeInTheDocument();
  });

  it('says who is inherited and through which campaigns', async () => {
    const { container } = renderInherited();

    const members = await screen.findByRole('list', { name: 'Members' });
    const [own, direct, through] = within(members).getAllByRole('listitem');
    expect(own).not.toHaveTextContent('Inherited');
    expect(direct).toHaveTextContent('Direct');
    expect(through).toHaveTextContent('Inherited');
    expect(through).toHaveTextContent('cleo@example.com · Through Shadows of Sharn, The Sunken Crown');
    expect(within(through).getByRole('combobox', { name: 'Role of Cleo' })).toHaveTextContent('Reader');
    expect(within(through).queryByRole('button', { name: 'Remove Cleo' })).not.toBeInTheDocument();
    expect(within(through).queryByRole('button', { name: 'Make owner: Cleo' })).not.toBeInTheDocument();

    await expectNoAxeViolations(container);
  });

  it('shows the role of an inherited member without a select to those who do not manage', async () => {
    renderInherited(undefined, false);

    const members = await screen.findByRole('list', { name: 'Members' });
    expect(within(members).getAllByRole('listitem')[2]).toHaveTextContent('Reader');
    expect(within(members).queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('makes an inherited member direct and undoes it by removing the direct membership', async () => {
    const user = userEvent.setup();
    const promoted = { ...inherited, role: 'CONTRIBUTOR', isInherited: false, campaigns: [] };
    const onMutation = vi.fn((name: string) =>
      name === 'useChangeWorldMemberRoleMutation'
        ? { changeWorldMemberRole: answerWith(owner, promoted) }
        : { removeWorldContributor: answerWith(owner, inherited) },
    );
    renderInherited(onMutation);

    await user.click(await screen.findByRole('combobox', { name: 'Role of Cleo' }));
    await user.click(await screen.findByRole('option', { name: 'Contributor' }));

    expect(onMutation).toHaveBeenLastCalledWith('useChangeWorldMemberRoleMutation', {
      id: 'world-1',
      userId: 'user-3',
      role: 'CONTRIBUTOR',
    });
    expect(await screen.findByRole('button', { name: 'Remove Cleo' })).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: /Undo/ }));

    expect(await screen.findByText('Inherited')).toBeInTheDocument();
    expect(onMutation).toHaveBeenLastCalledWith('useRemoveWorldContributorMutation', {
      id: 'world-1',
      userId: 'user-3',
    });
  });

  it('keeps an inherited member as a direct reader in one step', async () => {
    const user = userEvent.setup();
    const onMutation = vi.fn((name: string) =>
      name === 'useChangeWorldMemberRoleMutation'
        ? { changeWorldMemberRole: answerWith(owner, { ...inherited, isInherited: false, campaigns: [] }) }
        : { removeWorldContributor: answerWith(owner, inherited) },
    );
    renderInherited(onMutation);

    const keep = await screen.findByRole('button', { name: 'Keep Cleo as a direct member' });
    expect(screen.queryByRole('button', { name: 'Keep Bram as a direct member' })).not.toBeInTheDocument();
    await user.click(keep);

    expect(onMutation).toHaveBeenCalledExactlyOnceWith('useChangeWorldMemberRoleMutation', {
      id: 'world-1',
      userId: 'user-3',
      role: 'READER',
    });
    expect(await screen.findByRole('button', { name: 'Remove Cleo' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Keep Cleo as a direct member' })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: /Undo/ }));

    expect(await screen.findByText('Inherited')).toBeInTheDocument();
    expect(onMutation).toHaveBeenLastCalledWith('useRemoveWorldContributorMutation', {
      id: 'world-1',
      userId: 'user-3',
    });
  });

  it('gives a direct member the previous role back on undo', async () => {
    const user = userEvent.setup();
    const onMutation = vi.fn(() => ({
      changeWorldMemberRole: answerWith(owner, { ...contributor, role: 'READER' }),
    }));
    renderInherited(onMutation);

    await user.click(await screen.findByRole('combobox', { name: 'Role of Bram' }));
    await user.click(await screen.findByRole('option', { name: 'Reader' }));
    await user.click(await screen.findByRole('button', { name: /Undo/ }));

    expect(onMutation).toHaveBeenLastCalledWith('useChangeWorldMemberRoleMutation', {
      id: 'world-1',
      userId: 'user-2',
      role: 'CONTRIBUTOR',
    });
  });

  it.each([
    ['cleo@example.com', { email: 'cleo@example.com' }, /The link goes out by email/],
    ['Cleo', { name: 'Cleo' }, 'Copy the link of the invitation and send it.'],
  ])('invites %s and says how the link gets there', async (typed, invitee, hint) => {
    const user = userEvent.setup();
    const onMutation = vi.fn(() => ({
      inviteToWorld: {
        world: worldFixture({ membership: membershipFixture('World', { members: [owner] }) }),
        errors: null,
      },
    }));
    renderMembers(onMutation);

    await user.click(await screen.findByRole('button', { name: 'Name or email' }));
    await user.type(screen.getByPlaceholderText('Type a name or an email'), typed);
    await user.click(screen.getByRole('option', { name: `Invite ${typed}` }));
    await user.click(screen.getByRole('button', { name: 'Invite' }));

    expect(onMutation).toHaveBeenCalledWith('useInviteToWorldMutation', { id: 'world-1', invitee, locale: 'en' });
    expect(await screen.findByText(hint)).toBeInTheDocument();
  });

  it('transfers the ownership only after a confirmation', async () => {
    const user = userEvent.setup();
    const onMutation = vi.fn(() => ({
      transferWorldOwnership: {
        world: worldFixture({
          viewerRole: 'CONTRIBUTOR',
          membership: membershipFixture('World', {
            members: [
              { ...owner, role: 'CONTRIBUTOR' },
              { ...contributor, role: 'OWNER' },
            ],
            viewerCanManage: false,
          }),
        }),
        errors: null,
      },
    }));
    renderMembers(onMutation);

    await user.click(await screen.findByRole('button', { name: 'Make owner: Bram' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Transfer the world to Bram?' });
    expect(onMutation).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Transfer ownership' }));

    expect(onMutation).toHaveBeenCalledExactlyOnceWith('useTransferWorldOwnershipMutation', {
      id: 'world-1',
      newOwnerId: 'user-2',
    });
    expect(await screen.findByText('Bram now owns the world')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Invite' })).not.toBeInTheDocument();
  });

  it('removes a contributor at once and offers undo', async () => {
    const user = userEvent.setup();
    const answer = (members: (typeof owner)[]) => ({
      world: worldFixture({ membership: membershipFixture('World', { members }) }),
      errors: null,
    });
    const onMutation = vi.fn((name: string) =>
      name === 'useRemoveWorldContributorMutation'
        ? { removeWorldContributor: answer([owner]) }
        : { restoreWorldContributor: answer([owner, contributor]) },
    );
    renderMembers(onMutation);

    await user.click(await screen.findByRole('button', { name: 'Remove Bram' }));
    await user.click(await screen.findByRole('button', { name: /Undo/ }));

    expect(await screen.findByRole('button', { name: 'Remove Bram' })).toBeInTheDocument();
    expect(onMutation).toHaveBeenLastCalledWith('useRestoreWorldContributorMutation', {
      id: 'world-1',
      userId: 'user-2',
    });
  });
});
