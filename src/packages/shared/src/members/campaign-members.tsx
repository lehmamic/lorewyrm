import { useLingui } from '@lingui/react/macro';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { graphql, useFragment } from 'react-relay';
import { Link } from 'react-router';

import {
  AvatarSize,
  Badge,
  Card,
  ControlSize,
  Field,
  Heading,
  IconButton,
  MemberList,
  MemberRow,
  Select,
} from '@lorewyrm/design-system';

import { CampaignRole, useCampaignLabels } from '../campaigns/use-campaign-labels';
import { CharacterAvatar } from '../characters/character-avatar';
import { isFormerCharacter } from '../characters/character-status';
import { useCharacterLabels } from '../characters/use-character-labels';
import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useLocale } from '../i18n/locale-provider';
import { PageSection } from '../pages/page';
import { characterPath } from '../routing/app-path';
import type {
  campaignMembers_campaign$data,
  campaignMembers_campaign$key,
} from './__generated__/campaignMembers_campaign.graphql';
import type { inviteForm_query$key } from './__generated__/inviteForm_query.graphql';
import { MemberCharacters, MemberRoleSelect } from './campaign-members.styled';
import { InviteForm } from './invite-form';
import { RoleField } from './invite-form.styled';
import { AcceptedBadge, YouBadge } from './membership-badges';
import { type OpenInvitation, OpenInvitations } from './open-invitations';
import { useChangeCampaignMemberRoleMutation } from './use-change-campaign-member-role-mutation';
import { useInviteToCampaignMutation } from './use-invite-to-campaign-mutation';
import { usePersonName } from './use-person-name';
import { useRemoveCampaignMemberMutation } from './use-remove-campaign-member-mutation';
import { useRestoreCampaignInvitationMutation } from './use-restore-campaign-invitation-mutation';
import { useRestoreCampaignMemberMutation } from './use-restore-campaign-member-mutation';
import { useWithdrawCampaignInvitationMutation } from './use-withdraw-campaign-invitation-mutation';

type Member = campaignMembers_campaign$data['membership']['members'][number];

type CampaignMembersProps = {
  campaign: campaignMembers_campaign$key;
  query: inviteForm_query$key;
};

export function CampaignMembers({ campaign: campaignRef, query }: CampaignMembersProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { roleLabel } = useCampaignLabels();
  const personName = usePersonName();
  const { characterName } = useCharacterLabels();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const invite = useInviteToCampaignMutation();
  const changeRole = useChangeCampaignMemberRoleMutation();
  const removeMember = useRemoveCampaignMemberMutation();
  const restoreMember = useRestoreCampaignMemberMutation();
  const withdraw = useWithdrawCampaignInvitationMutation();
  const restoreInvitation = useRestoreCampaignInvitationMutation();
  const [inviteRole, setInviteRole] = useState<CampaignRole>(CampaignRole.Player);
  const { id, membership, characters } = useFragment(
    graphql`
      fragment campaignMembers_campaign on Campaign {
        id
        characters {
          id
          name
          status
          owner {
            userId
          }
          ...characterAvatar_character
        }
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
            role
            invitedAt
          }
        }
      }
    `,
    campaignRef,
  );
  const canManage = membership.viewerCanManage;
  const roleOptions = [CampaignRole.Player, CampaignRole.GameMaster].map((role) => ({
    value: role,
    label: role === CampaignRole.GameMaster ? t`Game master` : t`Player`,
  }));

  const change = async (member: Member, role: CampaignRole) => {
    const name = personName(member);
    const previous = member.role as CampaignRole;

    try {
      await changeRole.execute({ id, userId: member.userId, role });
      showUndo({
        title: role === CampaignRole.GameMaster ? t`${name} is now a game master` : t`${name} is now a player`,
        onUndo: () => void changeRole.execute({ id, userId: member.userId, role: previous }).catch(showError),
      });
    } catch (error) {
      showError(error);
    }
  };

  const remove = async (member: Member) => {
    const name = personName(member);

    try {
      await removeMember.execute({ id, userId: member.userId });
      showUndo({
        title: t`Removed ${name}`,
        onUndo: () => void restoreMember.execute({ id, userId: member.userId }).catch(showError),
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

  return (
    <>
      {canManage && (
        <InviteForm
          query={query}
          memberIds={membership.members.map((member) => member.userId)}
          description={t`Game masters see all secrets and preparations of the campaign, players do not.`}
          isProcessing={invite.isProcessing}
          onInvite={(invitee) => invite.execute({ id, invitee, role: inviteRole, locale })}
          roleField={
            <RoleField>
              <Field label={t`Role`}>
                <Select
                  options={roleOptions}
                  value={inviteRole}
                  onValueChange={(role) => setInviteRole(role as CampaignRole)}
                />
              </Field>
            </RoleField>
          }
        />
      )}

      <PageSection aria-labelledby="campaign-members">
        <Heading level={2} id="campaign-members">{t`Members`}</Heading>
        <Card>
          <MemberList aria-label={t`Members`}>
            {membership.members.map((member) => {
              const name = personName(member);
              const canChange = canManage && !member.isViewer;
              const own = characters.filter(
                (character) => character.owner?.userId === member.userId && !isFormerCharacter(character.status),
              );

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
                    canChange ? (
                      <>
                        <MemberRoleSelect>
                          <Select
                            size={ControlSize.Small}
                            aria-label={t`Role of ${name}`}
                            options={roleOptions}
                            value={member.role}
                            disabled={changeRole.isProcessing}
                            onValueChange={(role) => void change(member, role as CampaignRole)}
                          />
                        </MemberRoleSelect>
                        <IconButton
                          label={t`Remove ${name}`}
                          icon={<Trash2 aria-hidden />}
                          onClick={() => void remove(member)}
                        />
                      </>
                    ) : (
                      <Badge>{roleLabel(member.role)}</Badge>
                    )
                  }
                >
                  {own.length > 0 && (
                    <MemberCharacters aria-label={t`Characters of ${name}`}>
                      {own.map((character) => (
                        <li key={character.id}>
                          <Link to={characterPath(id, character.id)}>
                            <CharacterAvatar character={character} size={AvatarSize.Small} />
                            <span>{characterName(character.name)}</span>
                          </Link>
                        </li>
                      ))}
                    </MemberCharacters>
                  )}
                </MemberRow>
              );
            })}
          </MemberList>
        </Card>
      </PageSection>

      {canManage && (
        <OpenInvitations
          invitations={membership.invitations.map((invitation) => ({
            ...invitation,
            role: roleLabel(invitation.role),
          }))}
          onWithdraw={(invitation) => void withdrawInvitation(invitation)}
        />
      )}
    </>
  );
}
