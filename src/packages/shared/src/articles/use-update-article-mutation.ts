import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useUpdateArticleMutation as Mutation } from './__generated__/useUpdateArticleMutation.graphql';

const mutation = graphql`
  mutation useUpdateArticleMutation(
    $id: ID!
    $name: String!
    $category: ArticleCategory!
    $summary: String
    $content: String
    $parentId: ID
    $references: [ArticleReferenceInput!]!
    $transitions: [SceneTransitionInput!]
    $npc: NpcDetailsInput
    $aliases: [String!]
    $role: String
    $language: String
    $otherTexts: [ArticleTextInput!]
  ) {
    updateArticle(
      input: {
        id: $id
        name: $name
        category: $category
        summary: $summary
        content: $content
        parentId: $parentId
        references: $references
        transitions: $transitions
        npc: $npc
        aliases: $aliases
        role: $role
        language: $language
        otherTexts: $otherTexts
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
