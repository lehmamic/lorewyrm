import { useCallback } from 'react';

import { campaignArticlePath, worldWikiPath } from '../routing/app-path';
import type { ArticlePathOf } from './article-links';

export function useCampaignArticlePath(
  campaignId: string,
  world: { readonly worldId: string; readonly viewerCanView: boolean } | null | undefined,
): ArticlePathOf {
  const worldId = world?.viewerCanView ? world.worldId : null;

  return useCallback(
    (target) =>
      target.isCampaignArticle ? campaignArticlePath(campaignId, target) : worldId && worldWikiPath(worldId, target.id),
    [campaignId, worldId],
  );
}
