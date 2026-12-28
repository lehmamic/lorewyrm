import { useLingui } from '@lingui/react/macro';
import { graphql, useFragment } from 'react-relay';

import { Heading, HeadingSize, Text, TextColor } from '@lorewyrm/design-system';

import { LinkScopeKind } from '../links/can-link';
import { LinkKind } from '../links/link-kind';
import { LinkScope } from '../links/link-scope';
import { MarkdownText } from '../markdown/markdown-text';
import { hasNpcContent, NpcSections } from '../npcs/npc-sections';
import type { articleReading_article$key } from './__generated__/articleReading_article.graphql';
import { ArticleCategoryIcon } from './article-category-icon';
import { ArticleHeader, ArticleSummary, CategoryLine } from './article-view.styled';
import { useArticleLabels } from './use-article-labels';

export type ArticleReadingProps = {
  article: articleReading_article$key;
  campaignId: string | null;
  showName?: boolean;
  showNpcDetails?: boolean;
};

export function ArticleReading({
  article: articleKey,
  campaignId,
  showName = true,
  showNpcDetails = true,
}: ArticleReadingProps) {
  const { t } = useLingui();
  const { categoryLabel } = useArticleLabels();
  const { id, name, category, summary, content, isCampaignArticle, npc } = useFragment(
    graphql`
      fragment articleReading_article on Article {
        id
        name
        category
        summary
        content
        isCampaignArticle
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
          }
        }
      }
    `,
    articleKey,
  );

  return (
    <LinkScope
      scope={isCampaignArticle ? LinkScopeKind.Campaign : LinkScopeKind.World}
      self={{ kind: LinkKind.Article, id }}
    >
      <ArticleHeader>
        <CategoryLine>
          <ArticleCategoryIcon category={category} />
          {categoryLabel(category)}
        </CategoryLine>
        {showName && (
          <Heading level={2} size={HeadingSize.ExtraLarge}>
            {name}
          </Heading>
        )}
        {summary && <ArticleSummary>{summary}</ArticleSummary>}
      </ArticleHeader>
      {content && <MarkdownText>{content}</MarkdownText>}
      {!content && !(npc && hasNpcContent(npc)) && (
        <Text color={TextColor.Muted}>{t`This article has no content yet.`}</Text>
      )}
      {npc && campaignId && showNpcDetails && <NpcSections campaignId={campaignId} articleId={id} npc={npc} />}
    </LinkScope>
  );
}
