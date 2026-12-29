import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';

import { Combobox, type ComboboxOption } from '@lorewyrm/design-system';

import { ArticleCategoryIcon } from './article-category-icon';
import type { ArticleListItem } from './article-list-item';
import { useArticleLabels } from './use-article-labels';

const noneValue = '';

export type ArticleReferenceFieldProps = {
  value: string | null;
  onChange: (id: string | null) => void;
  candidates: readonly ArticleListItem[];
  preferredCategories?: readonly string[];
  createCategory?: string;
  onCreate?: (name: string, category: string) => void;
  id?: string;
  'aria-label'?: string;
};

export function ArticleReferenceField({
  value,
  onChange,
  candidates,
  preferredCategories = [],
  createCategory,
  onCreate,
  id,
  'aria-label': ariaLabel,
}: ArticleReferenceFieldProps) {
  const { t } = useLingui();
  const { categoryLabel } = useArticleLabels();
  const create = createCategory ?? preferredCategories[0];

  const options = useMemo<ComboboxOption[]>(() => {
    const preferred = new Set(preferredCategories);
    const rank = (article: ArticleListItem) => (preferred.size === 0 || preferred.has(article.category) ? 0 : 1);
    const sorted = [...candidates].sort(
      (left, right) => rank(left) - rank(right) || left.name.localeCompare(right.name),
    );

    return [
      { value: noneValue, label: t`None` },
      ...sorted.map((article) => ({
        value: article.id,
        label: article.name,
        description: categoryLabel(article.category),
        keywords: [...article.searchTexts],
        icon: <ArticleCategoryIcon category={article.category} />,
        group: article.isCampaignArticle ? t`Campaign` : t`World wiki`,
      })),
    ];
  }, [candidates, categoryLabel, preferredCategories, t]);

  return (
    <Combobox
      id={id}
      aria-label={ariaLabel}
      options={options}
      value={value ?? noneValue}
      onValueChange={(next) => onChange(next === noneValue ? null : next)}
      placeholder={t`None`}
      searchPlaceholder={t`Search articles`}
      emptyText={t`No article found`}
      onCreate={onCreate && create ? (name) => onCreate(name, create) : undefined}
      createLabel={
        create
          ? (name) => {
              const category = categoryLabel(create);
              return t`Create «${name}» as ${category}`;
            }
          : undefined
      }
    />
  );
}
