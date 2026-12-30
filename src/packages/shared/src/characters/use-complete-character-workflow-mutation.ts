import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useCompleteCharacterWorkflowMutation as Mutation } from './__generated__/useCompleteCharacterWorkflowMutation.graphql';

const mutation = graphql`
  mutation useCompleteCharacterWorkflowMutation($input: CompleteCharacterWorkflowInput!) {
    completeCharacterWorkflow(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.completeCharacterWorkflow.errors;

export function useCompleteCharacterWorkflowMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
