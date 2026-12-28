import { useLingui } from '@lingui/react/macro';
import { graphql } from 'react-relay';
import { useParams } from 'react-router';

import { WorldMembers } from '../../members/world-members';
import { useRevisitedQuery } from '../../relay/use-revisited-query';
import { AppPath } from '../../routing/app-path';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { worldMembersPageQuery } from './__generated__/worldMembersPageQuery.graphql';

function WorldMembersContent({ worldId }: { worldId: string }) {
  const { t } = useLingui();
  const data = useRevisitedQuery<worldMembersPageQuery>(
    graphql`
      query worldMembersPageQuery($id: ID!) {
        world(id: $id) {
          id
          name
          ...worldMembers_world
        }
        ...inviteForm_query
      }
    `,
    { id: worldId },
  );

  if (!data.world) {
    return <ResourceNotFound backTo={AppPath.Worlds} backLabel={t`Back to the worlds`} />;
  }

  return (
    <Page title={t`Members`} description={data.world.name}>
      <WorldMembers world={data.world} query={data} />
    </Page>
  );
}

export function WorldMembersPage() {
  const { worldId = '' } = useParams();

  return (
    <PageQueryBoundary>
      <WorldMembersContent key={worldId} worldId={worldId} />
    </PageQueryBoundary>
  );
}
