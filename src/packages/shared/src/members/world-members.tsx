import { useLingui } from '@lingui/react/macro';
import { Trash2 } from 'lucide-react';
import { graphql, useFragment } from 'react-relay';

import { Badge, Card, Heading, IconButton, MemberList, MemberRow, toast, Tone } from '@dm-tool/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useLocale } from '../i18n/locale-provider';
import { PageSection } from '../pages/page';
import { useWorldRoleLabel } from '../worlds/use-world-role-label';
import type { inviteForm_query$key } from './__generated__/inviteForm_query.graphql';
import type { worldMembers_world$data, worldMembers_world$key } from './__generated__/worldMembers_world.graphql';
import { InviteForm } from './invite-form';
import { AcceptedBadge, YouBadge } from './membership-badges';
import { type OpenInvitation, OpenInvitations } from './open-invitations';
import { TransferOwnershipDialog } from './transfer-ownership-dialog';
import { useInviteToWorldMutation } from './use-invite-to-world-mutation';
import { usePersonName } from './use-person-name';
import { useRemoveWorldContributorMutation } from './use-remove-world-contributor-mutation';
import { useRestoreWorldContributorMutation } from './use-restore-world-contributor-mutation';
import { useRestoreWorldInvitationMutation } from './use-restore-world-invitation-mutation';
import { useTransferWorldOwnershipMutation } from './use-transfer-world-ownership-mutation';
import { useWithdrawWorldInvitationMutation } from './use-withdraw-world-invitation-mutation';

type Member = worldMembers_world$data['membership']['members'][number];

type WorldMembersProps = {
  world: worldMembers_world$key;
  query: inviteForm_query$key;
};

export function WorldMembers({ world: worldRef, query }: WorldMembersProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const roleLabel = useWorldRoleLabel();
  const personName = usePersonName();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const invite = useInviteToWorldMutation();
  const removeContributor = useRemoveWorldContributorMutation();
  const restoreContributor = useRestoreWorldContributorMutation();
  const withdraw = useWithdrawWorldInvitationMutation();
  const restoreInvitation = useRestoreWorldInvitationMutation();
  const transfer = useTransferWorldOwnershipMutation();
  const { id, membership } = useFragment(
    graphql`
      fragment worldMembers_world on World {
        id
        membership {
          viewerCanManage
          members {
            userId
            displayName
            email
            role
            isViewer
          }
          invitations {
            invitationId
            token
            name
            email
            invitedAt
          }
        }
      }
    `,
    worldRef,
  );
  const canManage = membership.viewerCanManage;

  const remove = async (member: Member) => {
    const name = personName(member);

    try {
      await removeContributor.execute({ id, userId: member.userId });
      showUndo({
        title: t`Removed ${name}`,
        onUndo: () => void restoreContributor.execute({ id, userId: member.userId }).catch(showError),
      });
    } catch (error) {
      showError(error);
    }
  };

  const withdrawInvitation = async (invitation: OpenInvitation) => {
    const name = personName(invitation);
    const { invitationId } = invitation;

    try {
      await withdraw.execute({ id, invitationId });
      showUndo({
        title: t`Withdrew the invitation for ${name}`,
        onUndo: () => void restoreInvitation.execute({ id, invitationId }).catch(showError),
      });
    } catch (error) {
      showError(error);
    }
  };

  const transferTo = async (member: Member) => {
    const name = personName(member);

    try {
      await transfer.execute({ id, newOwnerId: member.userId });
      toast({ title: t`${name} now owns the world`, tone: Tone.Success });
    } catch (error) {
      showError(error);
    }
  };

  return (
    <>
      {canManage && (
        <InviteForm
          query={query}
          memberIds={membership.members.map((member) => member.userId)}
          description={t`Contributors read and write the world wiki. Secrets of a campaign stay with its game masters.`}
          isProcessing={invite.isProcessing}
          onInvite={(invitee) => invite.execute({ id, invitee, locale })}
        />
      )}

      <PageSection aria-labelledby="world-members">
        <Heading level={2} id="world-members">{t`Members`}</Heading>
        <Card>
          <MemberList aria-label={t`Members`}>
            {membership.members.map((member) => {
              const name = personName(member);

              return (
                <MemberRow
                  key={member.userId}
                  name={name}
                  detail={member.email}
                  badges={
                    <>
                      {member.isViewer && <YouBadge />}
                      {canManage && <AcceptedBadge />}
                    </>
                  }
                  controls={
                    <>
                      <Badge>{roleLabel(member.role)}</Badge>
                      {canManage && !member.isViewer && (
                        <>
                          <TransferOwnershipDialog
                            name={name}
                            isProcessing={transfer.isProcessing}
                            onConfirm={() => void transferTo(member)}
                          />
                          <IconButton
                            label={t`Remove ${name}`}
                            icon={<Trash2 aria-hidden />}
                            onClick={() => void remove(member)}
                          />
                        </>
                      )}
                    </>
                  }
                />
              );
            })}
          </MemberList>
        </Card>
      </PageSection>

      {canManage && (
        <OpenInvitations
          invitations={membership.invitations}
          onWithdraw={(invitation) => void withdrawInvitation(invitation)}
        />
      )}
    </>
  );
}
