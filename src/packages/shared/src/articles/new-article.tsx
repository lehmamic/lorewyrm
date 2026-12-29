import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';

import { Heading } from '@lorewyrm/design-system';

import { LinkScopeKind } from '../links/can-link';
import { LinkScope } from '../links/link-scope';
import { NewEntryForm, useOpenCreatedEntry } from '../new-entry/new-entry-form';
import { NewEntryRoot } from '../new-entry/new-entry-form.styled';
import { newEntrySchema } from '../new-entry/new-entry-url';
import { useUrlState } from '../routing/url-state';
import { ArticleCategory, isCampaignNpc, isCampaignOnlyCategory } from './article-category';
import { newArticleDraft } from './article-draft';
import { ArticleEditor } from './article-editor';
import type { ArticleListItem } from './article-list-item';
import { type ArticleScope, ArticleScopeKind } from './article-scope';
import { useCreateArticleInScope } from './use-create-article-in-scope';

export type NewArticleProps = {
  scope: ArticleScope;
  defaultCategory: ArticleCategory;
  articles: readonly ArticleListItem[];
  candidates: readonly ArticleListItem[];
  createdPath: (article: ArticleListItem) => string;
  onChanged: () => void;
  onCancel: (parent: ArticleListItem | undefined) => void;
};

function useNewArticleTitle() {
  const { t } = useLingui();

  return (category: ArticleCategory, isCampaignArticle: boolean) => {
    if (isCampaignNpc({ category, isCampaignArticle })) {
      return t`New NPC`;
    }
    switch (category) {
      case ArticleCategory.Scene:
        return t`New scene`;
      case ArticleCategory.Plot:
        return t`New plot`;
      default:
        return t`New article`;
    }
  };
}

function NewArticleForm({
  scope,
  defaultCategory,
  articles,
  candidates,
  createdPath,
  onChanged,
  onCancel,
}: NewArticleProps) {
  const { t } = useLingui();
  const titleOf = useNewArticleTitle();
  const openCreated = useOpenCreatedEntry();
  const { create, isProcessing } = useCreateArticleInScope(scope);
  const [start] = useUrlState(newEntrySchema);
  const isCampaign = scope.kind === ArticleScopeKind.Campaign;
  const parent = articles.find(({ id }) => id === start.parentId);
  const category =
    Object.values(ArticleCategory).find(
      (known) => known === start.category && (isCampaign || !isCampaignOnlyCategory(known)),
    ) ?? defaultCategory;
  const [draft] = useState(() => newArticleDraft(category, parent?.id ?? null));
  const title = titleOf(category, isCampaign);

  return (
    <NewEntryRoot>
      <Heading level={2}>{title}</Heading>
      <LinkScope scope={isCampaign ? LinkScopeKind.Campaign : LinkScopeKind.World}>
        <ArticleEditor
          articleId={null}
          saved={draft}
          label={title}
          submitLabel={t`Create`}
          scope={scope}
          articles={articles}
          candidates={candidates}
          isProcessing={isProcessing}
          onSave={async (input) => {
            const article = await create(input);
            onChanged();
            openCreated(createdPath(article));
          }}
          onCancel={() => onCancel(parent)}
          onCandidatesChanged={onChanged}
        />
      </LinkScope>
    </NewEntryRoot>
  );
}

export function NewArticle(props: NewArticleProps) {
  return (
    <NewEntryForm>
      <NewArticleForm {...props} />
    </NewEntryForm>
  );
}
