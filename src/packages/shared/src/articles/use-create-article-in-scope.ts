import { useCallback } from 'react';

import type { ArticleListItem } from './article-list-item';
import { type ArticleScope, ArticleScopeKind, scopeVariables } from './article-scope';
import { ArticleStatus } from './article-status';
import { useCreateArticleMutation } from './use-create-article-mutation';

export function useCreateArticleInScope(scope: ArticleScope) {
  const { execute, isProcessing } = useCreateArticleMutation();

  const create = useCallback(
    async (name: string, category: string, parentId: string | null = null): Promise<ArticleListItem> => {
      const response = await execute({
        ...scopeVariables(scope),
        name,
        category: category as never,
        parentId,
        summary: null,
      });
      const article = response.createArticle.article!;

      return {
        id: article.id,
        name: article.name,
        category: article.category,
        parentId,
        order: null,
        status: ArticleStatus.Draft,
        summary: null,
        isCampaignArticle: scope.kind === ArticleScopeKind.Campaign,
        isReleased: false,
      };
    },
    [execute, scope],
  );

  return { create, isProcessing };
}
