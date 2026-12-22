import { useLingui } from '@lingui/react/macro';
import { Swords } from 'lucide-react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link } from 'react-router';

import { Text, TextColor, TextSize } from '@lorewyrm/design-system';

import { ArticleCategoryIcon } from '../articles/article-category-icon';
import { campaignEncountersPath, campaignPlanPath } from '../routing/app-path';
import type { npcAppearancesQuery } from './__generated__/npcAppearancesQuery.graphql';
import { NpcLinkItem, NpcLinkList } from './npc.styled';

export function NpcAppearances({ campaignId, articleId }: { campaignId: string; articleId: string }) {
  const { t } = useLingui();
  const { node } = useLazyLoadQuery<npcAppearancesQuery>(
    graphql`
      query npcAppearancesQuery($id: ID!) {
        node(id: $id) {
          ... on Article {
            appearsIn {
              articles {
                articleId
                name
                category
              }
              encounters {
                encounterId
                title
              }
            }
          }
        }
      }
    `,
    { id: articleId },
    { fetchPolicy: 'store-and-network' },
  );
  const articles = node?.appearsIn?.articles ?? [];
  const encounters = node?.appearsIn?.encounters ?? [];

  if (articles.length + encounters.length === 0) {
    return (
      <Text size={TextSize.Small} color={TextColor.Muted}>
        {t`No plot, scene or encounter names this NPC yet.`}
      </Text>
    );
  }

  return (
    <NpcLinkList aria-label={t`Appears in`}>
      {articles.map((article) => (
        <NpcLinkItem key={article.articleId}>
          <ArticleCategoryIcon category={article.category} />
          <Link to={campaignPlanPath(campaignId, article.articleId)}>{article.name}</Link>
        </NpcLinkItem>
      ))}
      {encounters.map((encounter) => (
        <NpcLinkItem key={encounter.encounterId}>
          <Swords aria-hidden />
          <Link to={campaignEncountersPath(campaignId, encounter.encounterId)}>{encounter.title}</Link>
        </NpcLinkItem>
      ))}
    </NpcLinkList>
  );
}
