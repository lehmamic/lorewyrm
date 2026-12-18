import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useStartCharacterWorkflowMutation as Mutation } from './__generated__/useStartCharacterWorkflowMutation.graphql';

const mutation = graphql`
  mutation useStartCharacterWorkflowMutation($input: StartCharacterWorkflowInput!) {
    startCharacterWorkflow(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.startCharacterWorkflow.errors;

export function useStartCharacterWorkflowMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
