import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useSaveCharacterDraftMutation as Mutation } from './__generated__/useSaveCharacterDraftMutation.graphql';

const mutation = graphql`
  mutation useSaveCharacterDraftMutation($input: SaveCharacterDraftInput!) {
    saveCharacterDraft(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.saveCharacterDraft.errors;

export function useSaveCharacterDraftMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
