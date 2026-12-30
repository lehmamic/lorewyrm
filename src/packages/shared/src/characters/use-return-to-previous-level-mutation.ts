import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useReturnToPreviousLevelMutation as Mutation } from './__generated__/useReturnToPreviousLevelMutation.graphql';

const mutation = graphql`
  mutation useReturnToPreviousLevelMutation($input: ReturnToPreviousLevelInput!) {
    returnToPreviousLevel(input: $input) {
      character {
        id
        name
        status
        state
        draft {
          workflowId
          stepId
          state
          kept
          previousLevel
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

const errorsOf = (response: Mutation['response']) => response.returnToPreviousLevel.errors;

export function useReturnToPreviousLevelMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
