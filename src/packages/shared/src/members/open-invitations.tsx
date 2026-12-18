import { useLingui } from '@lingui/react/macro';
import { Link2, Trash2 } from 'lucide-react';

import {
  Badge,
  Button,
  Card,
  ControlSize,
  EmptyState,
  Heading,
  IconButton,
  MemberList,
  MemberRow,
} from '@dm-tool/design-system';

import { useDateFormat } from '../i18n/format-date';
import { PageSection } from '../pages/page';
import { type DateTimeWire, parseInstant, toZonedDateTime } from '../relay/scalars';
import { OpenBadge } from './membership-badges';
import { useCopyInvitationLink } from './use-copy-invitation-link';
import { usePersonName } from './use-person-name';

export type OpenInvitation = {
  invitationId: string;
  token: string;
  name: string | null | undefined;
  email: string | null | undefined;
  invitedAt: DateTimeWire;
  role?: string | null;
};

type OpenInvitationsProps = {
  invitations: readonly OpenInvitation[];
  onWithdraw: (invitation: OpenInvitation) => void;
};

export function OpenInvitations({ invitations, onWithdraw }: OpenInvitationsProps) {
  const { t } = useLingui();
  const dates = useDateFormat();
  const personName = usePersonName();
  const copyLink = useCopyInvitationLink();

  return (
    <PageSection aria-labelledby="open-invitations">
      <Heading level={2} id="open-invitations">{t`Open invitations`}</Heading>
      {invitations.length === 0 ? (
        <EmptyState title={t`No open invitations`} />
      ) : (
        <Card>
          <MemberList aria-label={t`Open invitations`}>
            {invitations.map((invitation) => {
              const name = personName(invitation);
              const date = dates.formatDate(toZonedDateTime(parseInstant(invitation.invitedAt)).toLocalDate());

              return (
                <MemberRow
                  key={invitation.invitationId}
                  name={name}
                  detail={t`Invited on ${date}`}
                  badges={
                    <>
                      <OpenBadge />
                      {invitation.role && <Badge>{invitation.role}</Badge>}
                    </>
                  }
                  controls={
                    <>
                      <Button
                        size={ControlSize.Small}
                        iconStart={<Link2 aria-hidden />}
                        aria-label={t`Copy the invitation link for ${name}`}
                        onClick={() => void copyLink(invitation.token)}
                      >
                        {t`Copy link`}
                      </Button>
                      <IconButton
                        label={t`Withdraw the invitation for ${name}`}
                        icon={<Trash2 aria-hidden />}
                        onClick={() => onWithdraw(invitation)}
                      />
                    </>
                  }
                />
              );
            })}
          </MemberList>
        </Card>
      )}
    </PageSection>
  );
}
