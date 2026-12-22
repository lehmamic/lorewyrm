import { useMemo } from 'react';

import type { SelectOptionGroup } from '@lorewyrm/design-system';

import { articleCategoryGroups, isCampaignOnlyCategory } from './article-category';
import { type ArticleScope, ArticleScopeKind } from './article-scope';
import { useArticleLabels } from './use-article-labels';

export function useCategoryOptions(scope: ArticleScope): SelectOptionGroup[] {
  const { categoryLabel, groupLabel } = useArticleLabels();

  return useMemo(
    () =>
      articleCategoryGroups.map(({ group, categories }) => ({
        label: groupLabel(group),
        options: categories
          .filter((category) => scope.kind === ArticleScopeKind.Campaign || !isCampaignOnlyCategory(category))
          .map((category) => ({ value: category, label: categoryLabel(category) })),
      })),
    [categoryLabel, groupLabel, scope.kind],
  );
}
