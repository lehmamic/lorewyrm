import { useParams } from 'react-router';

import { PageQueryBoundary } from '../page-query-boundary';
import { CampaignArticles } from './campaign-articles';
import { CampaignArticlesMode } from './campaign-articles-mode';

export function CampaignPlanPage() {
  const { campaignId = '', articleId = null } = useParams();

  return (
    <PageQueryBoundary>
      <CampaignArticles campaignId={campaignId} articleId={articleId} mode={CampaignArticlesMode.Plan} />
    </PageQueryBoundary>
  );
}
