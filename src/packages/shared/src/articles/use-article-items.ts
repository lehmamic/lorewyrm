import { useMemo } from 'react';
import { graphql, useFragment } from 'react-relay';

import type {
  useArticleItems_articles$data,
  useArticleItems_articles$key,
} from './__generated__/useArticleItems_articles.graphql';
import type { ArticleListItem } from './article-list-item';

const articlesFragment = graphql`
  fragment useArticleItems_articles on ArticleSummary @relay(plural: true) {
    articleId
    parentId
    name
    category
    order
    status
    summary
    searchTexts
    isCampaignArticle
    isPlayed
  }
`;

function toItems(articles: useArticleItems_articles$data): ArticleListItem[] {
  return articles.map((article) => ({
    id: article.articleId,
    parentId: article.parentId ?? null,
    name: article.name,
    category: article.category,
    order: article.order ?? null,
    status: article.status,
    summary: article.summary ?? null,
    searchTexts: article.searchTexts,
    isCampaignArticle: article.isCampaignArticle,
    isPlayed: article.isPlayed ?? null,
  }));
}

export function useArticleItems(articles: useArticleItems_articles$key | null | undefined): ArticleListItem[] {
  const loaded = useFragment(articlesFragment, articles ?? null);

  return useMemo(() => toItems(loaded ?? []), [loaded]);
}
