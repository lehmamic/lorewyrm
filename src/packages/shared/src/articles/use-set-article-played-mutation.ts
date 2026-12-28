import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useSetArticlePlayedMutation as Mutation } from './__generated__/useSetArticlePlayedMutation.graphql';

const mutation = graphql`
  mutation useSetArticlePlayedMutation($id: ID!, $isPlayed: Boolean!) {
    setArticlePlayed(input: { id: $id, isPlayed: $isPlayed }) {
      article {
        id
        isPlayed
        playedAt
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.setArticlePlayed.errors;

export function useSetArticlePlayedMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
