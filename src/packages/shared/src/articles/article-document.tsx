import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { graphql, useFragment } from 'react-relay';
import { useNavigate } from 'react-router';

import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useLocale } from '../i18n/locale-provider';
import { LinkScopeKind } from '../links/can-link';
import { LinkKind } from '../links/link-kind';
import { LinkScope } from '../links/link-scope';
import type { articleDocument_article$key } from './__generated__/articleDocument_article.graphql';
import type { ArticleCategory } from './article-category';
import { articleDraftOf } from './article-draft';
import { ArticleEditor, type ArticleEditRequest } from './article-editor';
import type { ArticlePathOf } from './article-links';
import type { ArticleListItem } from './article-list-item';
import type { ArticleScope } from './article-scope';
import { ArticleView } from './article-view';
import { useArticleEditCommand } from './use-article-edit-command';
import { useArticlePlayedChange } from './use-article-played-change';
import { useArticlePlayedCommands } from './use-article-played-commands';
import { useArticleStatusChange } from './use-article-status-change';
import { useArticleStatusCommands } from './use-article-status-commands';
import { useDeleteArticleMutation } from './use-delete-article-mutation';
import { useRestoreArticleMutation } from './use-restore-article-mutation';
import type { SceneEditing } from './use-scene-links';
import { useUpdateArticleMutation } from './use-update-article-mutation';

export type ArticleDocumentProps = {
  article: articleDocument_article$key;
  scope: ArticleScope;
  articles: readonly ArticleListItem[];
  candidates: readonly ArticleListItem[];
  scenes?: SceneEditing;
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
  scenes,
  pathOf,
  listPath,
  onChanged,
  onCreateChild,
}: ArticleDocumentProps) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const { locale } = useLocale();
  const [editing, setEditing] = useState<ArticleEditRequest | null>(null);
  const updateArticle = useUpdateArticleMutation();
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
        role
        language
        languages
        texts {
          language
          name
          aliases
          summary
          content
          role
          npc {
            appearance
            background
            motivation
            relationships
            rumours
            secret
          }
        }
        viewerCanEdit
        isCampaignArticle
        isPlayed
        npc {
          appearance
          background
          motivation
          relationships
          rumours
          secret
          vitals {
            maximumHitPoints
            damage
            temporaryHitPoints
            conditions {
              entryId
              level
            }
          }
          statblock {
            choices {
              choice
              options
            }
            entryId
            statblockId
            characterId
            character {
              id
              name
              status
            }
          }
          loot {
            entryId
            text
            count
          }
        }
        companion {
          id
          name
          viewerIsOwner
          viewerCanMakeNpc
          npcReturnRequestedAt
          owner {
            userId
            displayName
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

  const statusChange = useArticleStatusChange(article, onChanged);
  useArticleStatusCommands({
    status: article.status,
    isAvailable: article.viewerCanEdit && editing === null,
    change: statusChange.change,
  });
  const playedChange = useArticlePlayedChange(onChanged);
  useArticlePlayedCommands({
    id: article.id,
    isPlayed: article.isPlayed ?? null,
    isAvailable: article.viewerCanEdit && editing === null,
    change: playedChange.change,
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
              const path = pathOf(article);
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
          articleId={article.id}
          saved={articleDraftOf(article, articles, locale)}
          initialDraft={editing}
          label={t`Edit article`}
          submitLabel={t`Save`}
          scope={scope}
          articles={articles}
          candidates={candidates}
          isCompanion={article.companion != null}
          chosenEntryId={article.npc?.statblock?.choices.length ? (article.npc.statblock.entryId ?? null) : null}
          isProcessing={updateArticle.isProcessing}
          onSave={async (input) => {
            await updateArticle.execute({ id: article.id, ...input });
            setEditing(null);
            onChanged();
          }}
          onCancel={() => setEditing(null)}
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
      scenes={scenes}
      pathOf={pathOf}
      onEdit={() => setEditing({})}
      onDelete={() => void remove()}
      statusChange={statusChange}
      playedChange={playedChange}
      onCreateChild={(category) => onCreateChild(article.id, category)}
      isDeleting={deleteArticle.isProcessing}
      onChanged={onChanged}
    />
  );
}
