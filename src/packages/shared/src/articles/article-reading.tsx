import { useLingui } from '@lingui/react/macro';
import { graphql, useFragment } from 'react-relay';

import { Heading, HeadingSize, Text, TextColor } from '@lorewyrm/design-system';

import { LinkScopeKind } from '../links/can-link';
import { LinkKind } from '../links/link-kind';
import { LinkScope } from '../links/link-scope';
import { hasNpcContent, NpcSections } from '../npcs/npc-sections';
import type { articleReading_article$key } from './__generated__/articleReading_article.graphql';
import { ArticleCategoryIcon } from './article-category-icon';
import { ArticleLanguageHint, useTextLanguage } from './article-language-hint';
import { ArticleMarkdown } from './article-markdown';
import { ArticleHeader, ArticleSummary, CategoryLine } from './article-view.styled';
import { useArticleLabels } from './use-article-labels';

export const NpcDetails = {
  All: 'all' as NpcDetails,
  WithoutStatblock: 'without-statblock' as NpcDetails,
  None: 'none' as NpcDetails,
};
export type NpcDetails = 'all' | 'without-statblock' | 'none';

export type ArticleReadingProps = {
  article: articleReading_article$key;
  campaignId: string | null;
  showName?: boolean;
  npcDetails?: NpcDetails;
};

export function ArticleReading({
  article: articleKey,
  campaignId,
  showName = true,
  npcDetails = NpcDetails.All,
}: ArticleReadingProps) {
  const { t } = useLingui();
  const { categoryLabel } = useArticleLabels();
  const { id, name, category, summary, content, isCampaignArticle, npc, language, languages } = useFragment(
    graphql`
      fragment articleReading_article on Article {
        id
        name
        category
        summary
        content
        isCampaignArticle
        language
        languages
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
      }
    `,
    articleKey,
  );
  const lang = useTextLanguage(language);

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
          <Heading level={2} size={HeadingSize.ExtraLarge} lang={lang}>
            {name}
          </Heading>
        )}
        <ArticleLanguageHint language={language} languages={languages} />
        {summary && <ArticleSummary lang={lang}>{summary}</ArticleSummary>}
      </ArticleHeader>
      {content && <ArticleMarkdown language={language}>{content}</ArticleMarkdown>}
      {!content && !(npc && hasNpcContent(npc)) && (
        <Text color={TextColor.Muted}>{t`This article has no content yet.`}</Text>
      )}
      {npc && campaignId && npcDetails !== NpcDetails.None && (
        <NpcSections
          campaignId={campaignId}
          articleId={id}
          npc={npc}
          language={language}
          showStatblock={npcDetails === NpcDetails.All}
        />
      )}
    </LinkScope>
  );
}
