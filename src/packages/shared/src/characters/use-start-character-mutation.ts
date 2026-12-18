import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useStartCharacterMutation as Mutation } from './__generated__/useStartCharacterMutation.graphql';

const mutation = graphql`
  mutation useStartCharacterMutation($input: StartCharacterInput!) {
    startCharacter(input: $input) {
      character {
        id
        name
        status
        state
        draft {
          workflowId
          stepId
          state
        }
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.startCharacter.errors;

export function useStartCharacterMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
