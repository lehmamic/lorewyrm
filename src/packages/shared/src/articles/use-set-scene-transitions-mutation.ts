import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useSetSceneTransitionsMutation as Mutation } from './__generated__/useSetSceneTransitionsMutation.graphql';

const mutation = graphql`
  mutation useSetSceneTransitionsMutation($id: ID!, $transitions: [SceneTransitionInput!]!) {
    setSceneTransitions(input: { id: $id, transitions: $transitions }) {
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

const errorsOf = (response: Mutation['response']) => response.setSceneTransitions.errors;

export function useSetSceneTransitionsMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
