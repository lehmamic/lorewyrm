import { graphql } from 'react-relay';

import { useLinkIndex } from '../links/link-index-context';
import { LinkKind } from '../links/link-kind';
import { PeekFrame, PeekNotFound } from '../links/peek-frame';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import { entryTargetPath } from '../routing/app-path';
import type { articlePeekQuery } from './__generated__/articlePeekQuery.graphql';
import { ArticleReading } from './article-reading';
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
          }
        }
      }
    `,
    { id },
  );

  if (node?.__typename !== 'Article' || !node.reading) {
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
        <ArticleReading article={node.reading} campaignId={campaignId} showName={false} />
      </PeekArticle>
    </PeekFrame>
  );
}
