import { graphql } from 'react-relay';

import { useAssignedNpcs } from '../npcs/use-assigned-npcs';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import type { useSceneArticleQuery } from './__generated__/useSceneArticleQuery.graphql';

export function useSceneArticle(sceneId: string) {
  const { node } = useRevisitedQuery<useSceneArticleQuery>(
    graphql`
      query useSceneArticleQuery($id: ID!) {
        node(id: $id) {
          ... on Article {
            summary
            content
            language
            languages
            ...useAssignedNpcs_article @alias(as: "cast")
          }
        }
      }
    `,
    { id: sceneId },
  );

  return {
    summary: node?.summary ?? null,
    content: node?.content ?? '',
    language: node?.language ?? null,
    languages: node?.languages ?? null,
    assigned: useAssignedNpcs(node?.cast),
  };
}
