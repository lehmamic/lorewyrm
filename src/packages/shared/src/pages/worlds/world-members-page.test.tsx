import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@dm-tool/design-system/testing';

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

    await user.click(await screen.findByRole('button', { name: 'Make Bram the owner' }));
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
