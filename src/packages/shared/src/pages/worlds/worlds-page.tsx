import { useLingui } from '@lingui/react/macro';
import { Globe, Plus } from 'lucide-react';
import { graphql } from 'react-relay';
import { Link } from 'react-router';

import { Button, ButtonVariant, EmptyState } from '@lorewyrm/design-system';

import { useRevisitedQuery } from '../../relay/use-revisited-query';
import { AppPath } from '../../routing/app-path';
import { WorldCard } from '../../worlds/world-card';
import { CardGrid, Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { worldsPageQuery } from './__generated__/worldsPageQuery.graphql';

function WorldList() {
  const { t } = useLingui();
  const data = useRevisitedQuery<worldsPageQuery>(
    graphql`
      query worldsPageQuery {
        myWorlds {
          id
          ...worldCard_world
        }
      }
    `,
    {},
  );

  if (data.myWorlds.length === 0) {
    return (
      <EmptyState
        icon={<Globe />}
        title={t`No worlds yet`}
        description={t`Create your own world or pick an official setting.`}
        action={
          <Button asChild variant={ButtonVariant.Primary}>
            <Link to={AppPath.NewWorld}>{t`New world`}</Link>
          </Button>
        }
      />
    );
  }

  return (
    <CardGrid>
      {data.myWorlds.map((world) => (
        <WorldCard key={world.id} world={world} />
      ))}
    </CardGrid>
  );
}

export function WorldsPage() {
  const { t } = useLingui();

  return (
    <Page
      title={t`Worlds`}
      description={t`Your own worlds and the official settings you play in.`}
      actions={
        <Button asChild variant={ButtonVariant.Primary} iconStart={<Plus aria-hidden />}>
          <Link to={AppPath.NewWorld}>{t`New world`}</Link>
        </Button>
      }
    >
      <PageQueryBoundary>
        <WorldList />
      </PageQueryBoundary>
    </Page>
  );
}
