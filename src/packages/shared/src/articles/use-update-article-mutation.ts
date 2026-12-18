import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useUpdateArticleMutation as Mutation } from './__generated__/useUpdateArticleMutation.graphql';

const mutation = graphql`
  mutation useUpdateArticleMutation(
    $id: ID!
    $name: String!
    $category: ArticleCategory!
    $status: ArticleStatus!
    $summary: String
    $content: String
    $parentId: ID
    $references: [ArticleReferenceInput!]!
    $npc: NpcDetailsInput
  ) {
    updateArticle(
      input: {
        id: $id
        name: $name
        category: $category
        status: $status
        summary: $summary
        content: $content
        parentId: $parentId
        references: $references
        npc: $npc
      }
    ) {
      article {
        id
        ...articleDocument_article
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.updateArticle.errors;

export function useUpdateArticleMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
