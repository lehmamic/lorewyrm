import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useCreateArticleMutation as Mutation } from './__generated__/useCreateArticleMutation.graphql';

const mutation = graphql`
  mutation useCreateArticleMutation(
    $worldId: ID
    $campaignId: ID
    $name: String!
    $category: ArticleCategory!
    $parentId: ID
    $summary: String
    $content: String
    $references: [ArticleReferenceInput!]
    $transitions: [SceneTransitionInput!]
    $npc: NpcDetailsInput
    $aliases: [String!]
    $role: String
    $language: String
    $otherTexts: [ArticleTextInput!]
  ) {
    createArticle(
      input: {
        worldId: $worldId
        campaignId: $campaignId
        name: $name
        category: $category
        parentId: $parentId
        summary: $summary
        content: $content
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
        name
        category
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.createArticle.errors;

export function useCreateArticleMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
