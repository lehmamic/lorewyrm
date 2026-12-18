import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useDiscardCharacterWorkflowMutation as Mutation } from './__generated__/useDiscardCharacterWorkflowMutation.graphql';

const mutation = graphql`
  mutation useDiscardCharacterWorkflowMutation($input: DiscardCharacterWorkflowInput!) {
    discardCharacterWorkflow(input: $input) {
      character {
        id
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

const errorsOf = (response: Mutation['response']) => response.discardCharacterWorkflow.errors;

export function useDiscardCharacterWorkflowMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
