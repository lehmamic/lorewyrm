import { useLingui } from '@lingui/react/macro';
import { graphql } from 'react-relay';
import { useParams } from 'react-router';

import { useRevisitedQuery } from '../../relay/use-revisited-query';
import { campaignSessionsPath } from '../../routing/app-path';
import { SessionRunner } from '../../session-run/session-runner';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { PageQueryBoundary } from '../page-query-boundary';
import type { sessionRunPageQuery } from './__generated__/sessionRunPageQuery.graphql';

function SessionRun({ campaignId, sessionId }: { campaignId: string; sessionId: string }) {
  const { t } = useLingui();
  const { campaign, node } = useRevisitedQuery<sessionRunPageQuery>(
    graphql`
      query sessionRunPageQuery($campaignId: ID!, $id: ID!) {
        campaign(id: $campaignId) {
          id
          viewerCanEdit
          ...sessionRunner_campaign
        }
        node(id: $id) {
          __typename
          ... on Session {
            campaign {
              campaignId
            }
            ...sessionRunner_session @alias(as: "session")
          }
        }
      }
    `,
    { campaignId, id: sessionId },
  );
  const isOwnSession = node?.__typename === 'Session' && node.campaign.campaignId === campaignId;

  if (!campaign?.viewerCanEdit || !isOwnSession || !node.session) {
    return <ResourceNotFound backTo={campaignSessionsPath(campaignId)} backLabel={t`Back to the sessions`} />;
  }

  return <SessionRunner campaign={campaign} session={node.session} />;
}

export function SessionRunPage() {
  const { campaignId = '', sessionId = '' } = useParams();

  return (
    <PageQueryBoundary>
      <SessionRun key={sessionId} campaignId={campaignId} sessionId={sessionId} />
    </PageQueryBoundary>
  );
}
