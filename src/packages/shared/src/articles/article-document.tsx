import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { graphql, useFragment } from 'react-relay';
import { useNavigate } from 'react-router';

import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { LinkScopeKind } from '../links/can-link';
import { LinkKind } from '../links/link-kind';
import { LinkScope } from '../links/link-scope';
import type { articleDocument_article$key } from './__generated__/articleDocument_article.graphql';
import type { ArticleCategory } from './article-category';
import { ArticleEditor, type ArticleTextDraft } from './article-editor';
import type { ArticlePathOf } from './article-links';
import type { ArticleListItem } from './article-list-item';
import type { ArticleScope } from './article-scope';
import { ArticleView } from './article-view';
import type { SceneLink } from './scene-transitions';
import { useArticleEditCommand } from './use-article-edit-command';
import { useDeleteArticleMutation } from './use-delete-article-mutation';
import { useRestoreArticleMutation } from './use-restore-article-mutation';
import type { ChangeTransitions, RestoreTransition } from './use-scene-links';

export type ArticleDocumentProps = {
  article: articleDocument_article$key;
  scope: ArticleScope;
  articles: readonly ArticleListItem[];
  candidates: readonly ArticleListItem[];
  sceneLinks: readonly SceneLink[];
  onChangeTransitions: ChangeTransitions;
  onRestoreTransition: RestoreTransition;
  pathOf: ArticlePathOf;
  listPath: string;
  onChanged: () => void;
  onCreateChild: (parentId: string, category?: ArticleCategory) => void;
};

export function ArticleDocument({
  article: articleKey,
  scope,
  articles,
  candidates,
  sceneLinks,
  onChangeTransitions,
  onRestoreTransition,
  pathOf,
  listPath,
  onChanged,
  onCreateChild,
}: ArticleDocumentProps) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const [editing, setEditing] = useState<ArticleTextDraft | null>(null);
  const deleteArticle = useDeleteArticleMutation();
  const restoreArticle = useRestoreArticleMutation();
  const article = useFragment(
    graphql`
      fragment articleDocument_article on Article {
        id
        name
        aliases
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
            characterId
            character {
              name
            }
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
        transitions {
          condition
          target {
            articleId
            name
          }
        }
        ...articleReading_article
      }
    `,
    articleKey,
  );

  useArticleEditCommand({
    articleId: article.id,
    isAvailable: article.viewerCanEdit && editing === null,
    onEdit: setEditing,
  });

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
      <LinkScope
        scope={article.isCampaignArticle ? LinkScopeKind.Campaign : LinkScopeKind.World}
        self={{ kind: LinkKind.Article, id: article.id }}
      >
        <ArticleEditor
          article={article}
          initialDraft={editing}
          scope={scope}
          articles={articles}
          candidates={candidates}
          onCancel={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            onChanged();
          }}
          onCandidatesChanged={onChanged}
        />
      </LinkScope>
    );
  }

  return (
    <ArticleView
      article={article}
      scope={scope}
      articles={articles}
      sceneLinks={sceneLinks}
      onChangeTransitions={onChangeTransitions}
      onRestoreTransition={onRestoreTransition}
      pathOf={pathOf}
      onEdit={() => setEditing({})}
      onDelete={() => void remove()}
      onReleaseChanged={onChanged}
      onCreateChild={(category) => onCreateChild(article.id, category)}
      isDeleting={deleteArticle.isProcessing}
    />
  );
}
