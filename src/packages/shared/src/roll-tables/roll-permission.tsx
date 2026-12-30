import type { ReactNode } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { QueryBoundary } from '../relay/query-boundary';
import type { rollPermissionQuery } from './__generated__/rollPermissionQuery.graphql';

type Children = (canRoll: boolean) => ReactNode;

function OfCampaign({ campaignId, children }: { campaignId: string; children: Children }) {
  const { campaign } = useLazyLoadQuery<rollPermissionQuery>(
    graphql`
      query rollPermissionQuery($id: ID!) {
        campaign(id: $id) {
          id
          viewerCanEdit
        }
      }
    `,
    { id: campaignId },
    { fetchPolicy: 'store-or-network' },
  );

  return children(campaign?.viewerCanEdit ?? false);
}

// In a campaign only its game master rolls, outside of one anybody may.
export function RollPermission({ campaignId, children }: { campaignId: string | null; children: Children }) {
  return campaignId === null ? (
    children(true)
  ) : (
    <QueryBoundary fallback={children(false)} errorFallback={children(false)}>
      <OfCampaign campaignId={campaignId}>{children}</OfCampaign>
    </QueryBoundary>
  );
}
