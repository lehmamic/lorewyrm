import { useLingui } from '@lingui/react/macro';
import { Link } from 'react-router';

import { DescriptionDetails, DescriptionItem, DescriptionList, DescriptionTerm } from '@dm-tool/design-system';

import { isPerson } from '../npcs/npc-draft';
import type { ArticleData } from './article-data';
import type { ArticleLinkTarget, ArticlePathOf } from './article-links';
import type { ArticleListItem } from './article-list-item';
import { ArticleStatusDot } from './article-status-dot';
import { MetaValue } from './article-view.styled';
import { referenceFieldsOf } from './reference-fields';
import { useArticleLabels } from './use-article-labels';

export type ArticleFactsProps = {
  article: ArticleData;
  articles: readonly ArticleListItem[];
  pathOf: ArticlePathOf;
};

function ArticleLink({ target, name, pathOf }: { target: ArticleLinkTarget; name: string; pathOf: ArticlePathOf }) {
  const path = pathOf(target);

  return path ? <Link to={path}>{name}</Link> : <>{name}</>;
}

export function ArticleFacts({ article, articles, pathOf }: ArticleFactsProps) {
  const { t } = useLingui();
  const { categoryLabel, fieldLabel } = useArticleLabels();
  const parent = article.parentId ? articles.find((candidate) => candidate.id === article.parentId) : undefined;
  const isPlayerView = article.isCampaignArticle && !article.viewerCanEdit;
  const fields = referenceFieldsOf(article.category).filter(
    ({ name }) => !isPlayerView || article.references.some(({ field }) => field === name),
  );

  return (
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
      {isPerson(article.category) && (article.role || !isPlayerView) && (
        <DescriptionItem>
          <DescriptionTerm>{t`Role`}</DescriptionTerm>
          <DescriptionDetails>{article.role || <MetaValue>{t`Not set`}</MetaValue>}</DescriptionDetails>
        </DescriptionItem>
      )}
      {fields.map((field) => {
        const target = article.references.find((candidate) => candidate.field === field.name)?.target;

        return (
          <DescriptionItem key={field.name}>
            <DescriptionTerm>{fieldLabel(field.name)}</DescriptionTerm>
            <DescriptionDetails>
              {target ? (
                <ArticleLink target={{ ...target, id: target.articleId }} name={target.name} pathOf={pathOf} />
              ) : (
                <MetaValue>{t`Not set`}</MetaValue>
              )}
            </DescriptionDetails>
          </DescriptionItem>
        );
      })}
    </DescriptionList>
  );
}
