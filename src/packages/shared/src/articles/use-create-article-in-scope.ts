import { useCallback } from 'react';

import type { ArticleInput } from './article-draft';
import type { ArticleListItem } from './article-list-item';
import { type ArticleScope, ArticleScopeKind, scopeVariables } from './article-scope';
import { ArticleStatus } from './article-status';
import { useCreateArticleMutation } from './use-create-article-mutation';

type NewArticleInput = Omit<Partial<ArticleInput>, 'category'> & {
  name: string;
  category: string;
  parentId: string | null;
};

export function useCreateArticleInScope(scope: ArticleScope) {
  const { execute, isProcessing } = useCreateArticleMutation();

  const create = useCallback(
    async (input: NewArticleInput): Promise<ArticleListItem> => {
      const response = await execute({
        ...scopeVariables(scope),
        ...input,
        category: input.category as never,
      });
      const article = response.createArticle.article!;

      return {
        id: article.id,
        name: article.name,
        category: article.category,
        parentId: input.parentId,
        order: null,
        status: ArticleStatus.Draft,
        summary: input.summary ?? null,
        searchTexts: input.otherTexts?.map(({ name }) => name) ?? [],
        isCampaignArticle: scope.kind === ArticleScopeKind.Campaign,
        isPlayed: null,
      };
    },
    [execute, scope],
  );

  return { create, isProcessing };
}
