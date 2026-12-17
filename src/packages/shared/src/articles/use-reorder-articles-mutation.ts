import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useReorderArticlesMutation as Mutation } from './__generated__/useReorderArticlesMutation.graphql';

const mutation = graphql`
  mutation useReorderArticlesMutation($worldId: ID, $campaignId: ID, $parentId: ID, $orderedIds: [ID!]!) {
    reorderArticles(
      input: { worldId: $worldId, campaignId: $campaignId, parentId: $parentId, orderedIds: $orderedIds }
    ) {
      articles {
        articleId
        order
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.reorderArticles.errors;

export function useReorderArticlesMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
