import { useLingui } from '@lingui/react/macro';
import { Check, X } from 'lucide-react';
import { graphql, useFragment } from 'react-relay';
import { Link } from 'react-router';

import {
  Alert,
  Button,
  ButtonVariant,
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  Heading,
  HeadingSize,
} from '@lorewyrm/design-system';

import { CampaignRole } from '../campaigns/use-campaign-labels';
import type { invitationCard_invitation$key } from './__generated__/invitationCard_invitation.graphql';
import { invitationTargetPath, useAnswerInvitation } from './use-answer-invitation';

export const InvitationKind = {
  Campaign: 'CAMPAIGN' as InvitationKind,
  World: 'WORLD' as InvitationKind,
};
export type InvitationKind = 'CAMPAIGN' | 'WORLD';

type InvitationCardProps = {
  invitation: invitationCard_invitation$key;
  headingLevel: 2 | 3;
  onDeclined?: () => void;
};

export function InvitationCard({ invitation: invitationRef, headingLevel, onDeclined }: InvitationCardProps) {
  const { t } = useLingui();
  const invitation = useFragment(
    graphql`
      fragment invitationCard_invitation on Invitation {
        token
        kind
        campaignId
        worldId
        targetName
        role
        invitedBy
        viewerIsMember
      }
    `,
    invitationRef,
  );
  const { accept, decline, isAccepting, isDeclining } = useAnswerInvitation(invitation.token);
  const { targetName } = invitation;
  const inviter = invitation.invitedBy ?? t`Someone`;
  const isCampaign = invitation.kind === InvitationKind.Campaign;
  const description = !isCampaign
    ? t`${inviter} invites you to write this world with them.`
    : invitation.role === CampaignRole.GameMaster
      ? t`${inviter} invites you to lead this campaign with them.`
      : t`${inviter} invites you to play in this campaign.`;

  return (
    <Card role="group" aria-label={t`Invitation to ${targetName}`}>
      <CardHeader>
        <Heading level={headingLevel} size={HeadingSize.Small}>
          {targetName}
        </Heading>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      {invitation.viewerIsMember && <Alert description={t`You are already a member. The invitation stays open.`} />}
      <CardFooter>
        {invitation.viewerIsMember ? (
          <Button asChild variant={ButtonVariant.Primary}>
            <Link to={invitationTargetPath(invitation)}>{isCampaign ? t`Open campaign` : t`Open world`}</Link>
          </Button>
        ) : (
          <>
            <Button
              variant={ButtonVariant.Primary}
              iconStart={<Check aria-hidden />}
              isLoading={isAccepting}
              disabled={isDeclining}
              aria-label={t`Accept the invitation to ${targetName}`}
              onClick={() => void accept()}
            >
              {t`Accept`}
            </Button>
            <Button
              iconStart={<X aria-hidden />}
              isLoading={isDeclining}
              disabled={isAccepting}
              aria-label={t`Decline the invitation to ${targetName}`}
              onClick={() => void decline().then((declined) => declined && onDeclined?.())}
            >
              {t`Decline`}
            </Button>
          </>
        )}
      </CardFooter>
    </Card>
  );
}
