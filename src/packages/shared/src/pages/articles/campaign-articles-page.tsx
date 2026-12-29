import { useParams } from 'react-router';

import { PageQueryBoundary } from '../page-query-boundary';
import { CampaignArticles } from './campaign-articles';
import { CampaignArticlesMode } from './campaign-articles-mode';

export function CampaignArticlesPage({ isCreating = false }: { isCreating?: boolean }) {
  const { campaignId = '', articleId = null } = useParams();

  return (
    <PageQueryBoundary>
      <CampaignArticles
        campaignId={campaignId}
        articleId={articleId}
        isCreating={isCreating}
        mode={CampaignArticlesMode.Articles}
      />
    </PageQueryBoundary>
  );
}
