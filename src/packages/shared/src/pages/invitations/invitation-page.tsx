import { useLingui } from '@lingui/react/macro';
import { MailX } from 'lucide-react';
import { graphql } from 'react-relay';
import { Link, useNavigate, useParams } from 'react-router';

import { Button, ContentWidth, EmptyState } from '@lorewyrm/design-system';

import { InvitationCard } from '../../members/invitation-card';
import { useFreshQuery } from '../../relay/use-fresh-query';
import { AppPath } from '../../routing/app-path';
import { Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { invitationPageQuery } from './__generated__/invitationPageQuery.graphql';

function InvitationContent({ token }: { token: string }) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const data = useFreshQuery<invitationPageQuery>(
    graphql`
      query invitationPageQuery($token: String!) {
        invitation(token: $token) {
          ...invitationCard_invitation
        }
      }
    `,
    { token },
  );

  if (!data.invitation) {
    return (
      <EmptyState
        icon={<MailX />}
        title={t`This invitation is no longer open`}
        description={t`It was already used, withdrawn or meant for another account. Ask for a new one.`}
        action={
          <Button asChild>
            <Link to={AppPath.Dashboard}>{t`Back to the dashboard`}</Link>
          </Button>
        }
      />
    );
  }

  return (
    <InvitationCard
      invitation={data.invitation}
      headingLevel={2}
      onDeclined={() => void navigate(AppPath.Dashboard, { replace: true })}
    />
  );
}

export function InvitationPage() {
  const { t } = useLingui();
  const { token = '' } = useParams();

  return (
    <Page width={ContentWidth.Form} title={t`Invitation`}>
      <PageQueryBoundary>
        <InvitationContent key={token} token={token} />
      </PageQueryBoundary>
    </Page>
  );
}
