import { useLingui } from '@lingui/react/macro';
import { Lock } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { graphql } from 'react-relay';
import { Link } from 'react-router';

import { ContentArea, EmptyState } from '@lorewyrm/design-system';

import { isCampaignNpc } from '../../articles/article-category';
import type { ArticleListItem } from '../../articles/article-list-item';
import { ArticleScopeKind } from '../../articles/article-scope';
import { articlesWithoutNpcs } from '../../articles/articles-without-npcs';
import { storylineArticles } from '../../articles/storyline-tree';
import { useCampaignArticlePath } from '../../articles/use-campaign-article-path';
import { useRevisitedQuery } from '../../relay/use-revisited-query';
import {
  AppPath,
  campaignArticlesPath,
  campaignNpcsPath,
  campaignPath,
  campaignPlanPath,
} from '../../routing/app-path';
import { Redirect } from '../../routing/redirect';
import { ResourceNotFound } from '../not-found/resource-not-found';
import type { campaignArticlesQuery } from './__generated__/campaignArticlesQuery.graphql';
import { ArticlesWorkspace } from './articles-workspace';
import { CampaignArticlesMode } from './campaign-articles-mode';

export type CampaignArticlesProps = {
  campaignId: string;
  articleId: string | null;
  isCreating: boolean;
  mode: CampaignArticlesMode;
};

const storylineWithoutNpcs = (articles: readonly ArticleListItem[]) => articlesWithoutNpcs(storylineArticles(articles));

export function CampaignArticles({ campaignId, articleId, isCreating, mode }: CampaignArticlesProps) {
  const { t } = useLingui();
  const isPlan = mode === CampaignArticlesMode.Plan;
  const listPath = isPlan ? campaignPlanPath : campaignArticlesPath;
  const [fetchKey, setFetchKey] = useState(0);
  const data = useRevisitedQuery<campaignArticlesQuery>(
    graphql`
      query campaignArticlesQuery($id: ID!) {
        campaign(id: $id) {
          id
          name
          viewerCanEdit
          world {
            worldId
            viewerCanView
          }
          articles {
            articleId
            category
            isCampaignArticle
            ...useArticleItems_articles
          }
          sceneTransitions {
            ...articlesWorkspace_sceneLinks
          }
          worldArticles {
            ...useArticleItems_articles
          }
        }
      }
    `,
    { id: campaignId },
    { fetchKey },
  );
  const refresh = useCallback(() => setFetchKey((key) => key + 1), []);
  const scope = useMemo(() => ({ kind: ArticleScopeKind.Campaign, id: campaignId }), [campaignId]);
  const pathOf = useCampaignArticlePath(campaignId, data.campaign?.world);
  const active = data.campaign?.articles.find((article) => article.articleId === articleId);

  if (!data.campaign) {
    return <ResourceNotFound backTo={AppPath.Campaigns} backLabel={t`Back to the campaigns`} />;
  }

  if (isPlan && !data.campaign.viewerCanEdit) {
    return (
      <ContentArea>
        <EmptyState
          icon={<Lock />}
          title={t`Only the game masters plan the campaign`}
          action={<Link to={campaignPath(data.campaign.id)}>{t`Back to the campaign`}</Link>}
        />
      </ContentArea>
    );
  }

  if (active && isCampaignNpc(active)) {
    return <Redirect to={campaignNpcsPath(campaignId, active.articleId)} />;
  }

  return (
    <ArticlesWorkspace
      key={campaignId}
      scope={scope}
      title={isPlan ? t`Plan` : t`Articles`}
      subtitle={<Link to={campaignPath(data.campaign.id)}>{data.campaign.name}</Link>}
      articles={data.campaign.articles}
      sceneLinks={data.campaign.sceneTransitions}
      treeOf={isPlan ? storylineWithoutNpcs : articlesWithoutNpcs}
      isStoryline={isPlan}
      referenceArticles={data.campaign.worldArticles}
      canEdit={data.campaign.viewerCanEdit}
      activeArticleId={articleId}
      isCreating={isCreating}
      articlePath={(id, search) => listPath(campaignId, id, search)}
      listPath={(search) => listPath(campaignId, undefined, search)}
      pathOf={pathOf}
      fetchKey={fetchKey}
      onChanged={refresh}
    />
  );
}
