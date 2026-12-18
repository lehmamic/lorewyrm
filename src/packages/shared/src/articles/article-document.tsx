import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { graphql, useFragment } from 'react-relay';
import { useNavigate } from 'react-router';

import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import type { articleDocument_article$key } from './__generated__/articleDocument_article.graphql';
import { ArticleEditor } from './article-editor';
import type { ArticlePathOf } from './article-links';
import type { ArticleListItem } from './article-list-item';
import type { ArticleScope } from './article-scope';
import { ArticleView } from './article-view';
import { useDeleteArticleMutation } from './use-delete-article-mutation';
import { useRestoreArticleMutation } from './use-restore-article-mutation';

export type ArticleDocumentProps = {
  article: articleDocument_article$key;
  scope: ArticleScope;
  articles: readonly ArticleListItem[];
  candidates: readonly ArticleListItem[];
  pathOf: ArticlePathOf;
  listPath: string;
  onChanged: () => void;
  onCreateChild: (parentId: string) => void;
};

export function ArticleDocument({
  article: articleKey,
  scope,
  articles,
  candidates,
  pathOf,
  listPath,
  onChanged,
  onCreateChild,
}: ArticleDocumentProps) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const [editing, setEditing] = useState(false);
  const deleteArticle = useDeleteArticleMutation();
  const restoreArticle = useRestoreArticleMutation();
  const article = useFragment(
    graphql`
      fragment articleDocument_article on Article {
        id
        name
        category
        parentId
        status
        summary
        content
        viewerCanEdit
        isCampaignArticle
        isReleased
        npc {
          appearance
          background
          motivation
          relationships
          rumours
          secret
          statblock {
            entryId
            statblockId
          }
          loot {
            entryId
            text
          }
        }
        references {
          field
          target {
            articleId
            name
            category
            isCampaignArticle
          }
        }
      }
    `,
    articleKey,
  );

  const remove = async () => {
    try {
      await deleteArticle.execute({ id: article.id });
      onChanged();
      void navigate(listPath);
      const name = article.name;
      showUndo({
        title: t`${name} deleted`,
        onUndo: () =>
          void restoreArticle
            .execute({ id: article.id })
            .then(() => {
              onChanged();
              const path = pathOf({ id: article.id, isCampaignArticle: article.isCampaignArticle });
              if (path) {
                void navigate(path);
              }
            })
            .catch(showError),
      });
    } catch (error) {
      showError(error);
    }
  };

  if (editing) {
    return (
      <ArticleEditor
        article={article}
        scope={scope}
        articles={articles}
        candidates={candidates}
        onCancel={() => setEditing(false)}
        onSaved={() => {
          setEditing(false);
          onChanged();
        }}
        onCandidatesChanged={onChanged}
      />
    );
  }

  return (
    <ArticleView
      article={article}
      scope={scope}
      articles={articles}
      pathOf={pathOf}
      onEdit={() => setEditing(true)}
      onDelete={() => void remove()}
      onReleaseChanged={onChanged}
      onCreateChild={() => onCreateChild(article.id)}
      isDeleting={deleteArticle.isProcessing}
    />
  );
}
