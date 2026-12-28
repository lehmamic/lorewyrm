import { useLingui } from '@lingui/react/macro';
import { useDeferredValue } from 'react';
import { graphql } from 'react-relay';
import { Link, useParams } from 'react-router';

import { PrintLink } from '../../print/print-link';
import { useRevisitedQuery } from '../../relay/use-revisited-query';
import { AppPath, campaignPath, campaignStoryPrintPath } from '../../routing/app-path';
import { readUrlState, UrlHistory, useUrlState } from '../../routing/url-state';
import { useRouterLocation } from '../../routing/use-router-location';
import { StoryResults } from '../../story/story.styled';
import { asPlayersValue, storyPageSchema, storySchema, storySearch, storyShowOf } from '../../story/story-filter';
import { StoryList } from '../../story/story-list';
import { StoryToolbar } from '../../story/story-toolbar';
import { useStoryCharacters } from '../../story/use-story-characters';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { campaignStoryPageQuery } from './__generated__/campaignStoryPageQuery.graphql';

function StoryBrowser({ campaignId, canPreview }: { campaignId: string; canPreview: boolean }) {
  const [filters, change] = useUrlState(storyPageSchema);
  const deferred = useDeferredValue(filters);
  const asPlayers = canPreview && deferred.as === asPlayersValue;
  const characters = useStoryCharacters(campaignId, asPlayers);
  const show = storyShowOf(deferred.show, characters);
  const listKey = storySearch(deferred);
  const readLocation = useRouterLocation();
  // The former list stays visible until the new one is there. Its pages do not count for the new filter.
  const changePage = (page: number) => {
    if (listKey === storySearch(readUrlState(storySchema, new URLSearchParams(readLocation()?.search)))) {
      change({ page }, { history: UrlHistory.Replace });
    }
  };

  return (
    <>
      <StoryToolbar
        characters={characters}
        show={storyShowOf(filters.show, characters).value}
        order={filters.order}
        asPlayers={filters.as === asPlayersValue}
        canPreview={canPreview}
        onShowChange={(next) => change({ show: next })}
        onOrderChange={(order) => change({ order })}
        onAsPlayersChange={(next) => change({ as: next ? asPlayersValue : null })}
      />
      <StoryResults aria-busy={deferred !== filters}>
        <PageQueryBoundary>
          <StoryList
            campaignId={campaignId}
            show={show}
            order={deferred.order}
            asPlayers={asPlayers}
            page={deferred.page}
            listKey={listKey}
            onPageChange={changePage}
            onShowEverything={() => change({ show: null })}
          />
        </PageQueryBoundary>
      </StoryResults>
    </>
  );
}

function CampaignStory({ campaignId }: { campaignId: string }) {
  const { t } = useLingui();
  const [filters] = useUrlState(storyPageSchema);
  const { campaign } = useRevisitedQuery<campaignStoryPageQuery>(
    graphql`
      query campaignStoryPageQuery($id: ID!) {
        campaign(id: $id) {
          id
          name
          viewerCanEdit
        }
      }
    `,
    { id: campaignId },
  );

  if (!campaign) {
    return <ResourceNotFound backTo={AppPath.Campaigns} backLabel={t`Back to the campaigns`} />;
  }

  return (
    <Page
      title={t`The story so far`}
      description={<Link to={campaignPath(campaignId)}>{campaign.name}</Link>}
      actions={
        <PrintLink
          id="story.print"
          label={t`Print the story`}
          path={campaignStoryPrintPath(campaignId, storySearch(filters))}
        />
      }
    >
      <PageQueryBoundary>
        <StoryBrowser campaignId={campaignId} canPreview={campaign.viewerCanEdit} />
      </PageQueryBoundary>
    </Page>
  );
}

export function CampaignStoryPage() {
  const { campaignId = '' } = useParams();

  return (
    <PageQueryBoundary key={campaignId}>
      <CampaignStory campaignId={campaignId} />
    </PageQueryBoundary>
  );
}
