import { graphql } from 'react-relay';

import { useLinkIndex } from '../links/link-index-context';
import { LinkKind } from '../links/link-kind';
import { PeekFrame, PeekNotFound } from '../links/peek-frame';
import { NpcPeekSheet } from '../npcs/npc-peek-sheet';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import { entryTargetPath } from '../routing/app-path';
import type { articlePeekQuery } from './__generated__/articlePeekQuery.graphql';
import { ArticleReading, NpcDetails } from './article-reading';
import { PeekArticle } from './article-view.styled';

export function ArticlePeek({ id, campaignId }: { id: string; campaignId: string | null }) {
  const worldId = useLinkIndex()?.worldId ?? null;
  const { node } = useRevisitedQuery<articlePeekQuery>(
    graphql`
      query articlePeekQuery($id: ID!) {
        node(id: $id) {
          __typename
          ... on Article {
            id
            name
            category
            isCampaignArticle
            ...articleReading_article @alias(as: "reading")
            ...npcPeekSheet_article @alias(as: "sheet")
          }
        }
      }
    `,
    { id },
  );

  if (node?.__typename !== 'Article' || !node.reading || !node.sheet) {
    return <PeekNotFound />;
  }

  return (
    <PeekFrame
      title={node.name}
      path={entryTargetPath(
        { kind: LinkKind.Article, id, category: node.category, isCampaignArticle: node.isCampaignArticle },
        { campaignId, worldId },
      )}
    >
      <PeekArticle>
        {campaignId && <NpcPeekSheet article={node.sheet} campaignId={campaignId} />}
        <ArticleReading
          article={node.reading}
          campaignId={campaignId}
          showName={false}
          npcDetails={NpcDetails.WithoutStatblock}
        />
      </PeekArticle>
    </PeekFrame>
  );
}
