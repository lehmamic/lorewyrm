import { useLingui } from '@lingui/react/macro';
import { FilePlus2, Pencil, Trash2 } from 'lucide-react';
import { Link } from 'react-router';

import {
  Button,
  ButtonVariant,
  ControlSize,
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
  DocumentAside,
  DocumentFooter,
  DocumentLayout,
  DocumentMain,
  Heading,
  HeadingSize,
  Text,
  TextColor,
} from '@dm-tool/design-system';

import { EncounterLinkKind } from '../encounters/encounter-link';
import { LinkedEncounters } from '../encounters/linked-encounters';
import { MarkdownText } from '../markdown/markdown-text';
import { NpcRelease } from '../npcs/npc-release';
import { hasNpcContent, NpcSections } from '../npcs/npc-sections';
import { ArticleCategory } from './article-category';
import { ArticleCategoryIcon } from './article-category-icon';
import type { ArticleData } from './article-data';
import type { ArticleLinkTarget, ArticlePathOf } from './article-links';
import type { ArticleListItem } from './article-list-item';
import { type ArticleScope } from './article-scope';
import { ArticleStatusDot } from './article-status-dot';
import {
  ArticleActions,
  ArticleEncounters,
  ArticleHeader,
  ArticleSummary,
  CategoryLine,
  MetaValue,
} from './article-view.styled';
import { PlotScenes } from './plot-scenes';
import { referenceFieldsOf } from './reference-fields';
import { SceneLinks } from './scene-links';
import type { SceneLink } from './scene-transitions';
import { useArticleLabels } from './use-article-labels';
import type { ChangeTransitions, RestoreTransition } from './use-scene-links';

export type ArticleViewProps = {
  article: ArticleData;
  scope: ArticleScope;
  articles: readonly ArticleListItem[];
  sceneLinks: readonly SceneLink[];
  onChangeTransitions: ChangeTransitions;
  onRestoreTransition: RestoreTransition;
  pathOf: ArticlePathOf;
  onEdit: () => void;
  onDelete: () => void;
  onReleaseChanged: () => void;
  onCreateChild: (category?: ArticleCategory) => void;
  isDeleting: boolean;
};

function ArticleLink({ target, name, pathOf }: { target: ArticleLinkTarget; name: string; pathOf: ArticlePathOf }) {
  const path = pathOf(target);

  return path ? <Link to={path}>{name}</Link> : <>{name}</>;
}

export function ArticleView({
  article,
  scope,
  articles,
  sceneLinks,
  onChangeTransitions,
  onRestoreTransition,
  pathOf,
  onEdit,
  onDelete,
  onReleaseChanged,
  onCreateChild,
  isDeleting,
}: ArticleViewProps) {
  const { t } = useLingui();
  const { categoryLabel, fieldLabel } = useArticleLabels();
  const parent = article.parentId ? articles.find((candidate) => candidate.id === article.parentId) : undefined;
  const isPlayerView = article.isCampaignArticle && !article.viewerCanEdit;
  const fields = referenceFieldsOf(article.category).filter(
    ({ name }) => !isPlayerView || article.references.some(({ field }) => field === name),
  );
  const { npc } = article;

  return (
    <DocumentLayout>
      <DocumentMain>
        <ArticleHeader>
          <CategoryLine>
            <ArticleCategoryIcon category={article.category} />
            {categoryLabel(article.category)}
          </CategoryLine>
          <Heading level={2} size={HeadingSize.ExtraLarge}>
            {article.name}
          </Heading>
          {article.summary && <ArticleSummary>{article.summary}</ArticleSummary>}
        </ArticleHeader>
        {article.content && <MarkdownText>{article.content}</MarkdownText>}
        {!article.content && !(npc && hasNpcContent(npc)) && (
          <Text color={TextColor.Muted}>{t`This article has no content yet.`}</Text>
        )}
        {npc && <NpcSections campaignId={scope.id} npc={npc} />}
      </DocumentMain>
      <DocumentAside label={t`Details`}>
        {article.viewerCanEdit && (
          <ArticleActions>
            <Button
              size={ControlSize.Small}
              variant={ButtonVariant.Primary}
              iconStart={<Pencil aria-hidden />}
              onClick={onEdit}
            >
              {t`Edit`}
            </Button>
            <Button size={ControlSize.Small} iconStart={<FilePlus2 aria-hidden />} onClick={() => onCreateChild()}>
              {t`New sub-article`}
            </Button>
            <Button
              size={ControlSize.Small}
              variant={ButtonVariant.Ghost}
              iconStart={<Trash2 aria-hidden />}
              onClick={onDelete}
              disabled={isDeleting}
            >
              {t`Delete`}
            </Button>
          </ArticleActions>
        )}
        {article.viewerCanEdit && npc && (
          <NpcRelease articleId={article.id} isReleased={article.isReleased} onChanged={onReleaseChanged} />
        )}
        <DescriptionList>
          <DescriptionItem>
            <DescriptionTerm>{t`Category`}</DescriptionTerm>
            <DescriptionDetails>{categoryLabel(article.category)}</DescriptionDetails>
          </DescriptionItem>
          {!isPlayerView && (
            <DescriptionItem>
              <DescriptionTerm>{t`Status`}</DescriptionTerm>
              <DescriptionDetails>
                <ArticleStatusDot status={article.status} showLabel />
              </DescriptionDetails>
            </DescriptionItem>
          )}
          {(parent || !isPlayerView) && (
            <DescriptionItem>
              <DescriptionTerm>{t`Belongs to`}</DescriptionTerm>
              <DescriptionDetails>
                {parent ? (
                  <ArticleLink target={parent} name={parent.name} pathOf={pathOf} />
                ) : (
                  <MetaValue>{t`Top level`}</MetaValue>
                )}
              </DescriptionDetails>
            </DescriptionItem>
          )}
          {fields.map((field) => {
            const reference = article.references.find((candidate) => candidate.field === field.name);

            return (
              <DescriptionItem key={field.name}>
                <DescriptionTerm>{fieldLabel(field.name)}</DescriptionTerm>
                <DescriptionDetails>
                  {reference ? (
                    <ArticleLink
                      target={{ id: reference.target.articleId, isCampaignArticle: reference.target.isCampaignArticle }}
                      name={reference.target.name}
                      pathOf={pathOf}
                    />
                  ) : (
                    <MetaValue>{t`Not set`}</MetaValue>
                  )}
                </DescriptionDetails>
              </DescriptionItem>
            );
          })}
        </DescriptionList>
        {article.category === ArticleCategory.Scene && (
          <SceneLinks article={article} articles={articles} sceneLinks={sceneLinks} pathOf={pathOf} />
        )}
        {article.category === ArticleCategory.Scene && article.isCampaignArticle && article.viewerCanEdit && (
          <ArticleEncounters>
            <LinkedEncounters campaignId={scope.id} target={{ kind: EncounterLinkKind.Scene, id: article.id }} />
          </ArticleEncounters>
        )}
      </DocumentAside>
      {article.category === ArticleCategory.Plot && article.isCampaignArticle && (
        <DocumentFooter>
          <PlotScenes
            plot={article}
            articles={articles}
            sceneLinks={sceneLinks}
            pathOf={pathOf}
            onCreateScene={() => onCreateChild(ArticleCategory.Scene)}
            onChangeTransitions={onChangeTransitions}
            onRestoreTransition={onRestoreTransition}
          />
        </DocumentFooter>
      )}
    </DocumentLayout>
  );
}
