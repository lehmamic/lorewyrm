import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeSessionNotesMutation as Mutation } from './__generated__/useChangeSessionNotesMutation.graphql';

const mutation = graphql`
  mutation useChangeSessionNotesMutation($input: ChangeSessionNotesInput!) {
    changeSessionNotes(input: $input) {
      session {
        id
        ...sessionRunFields
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.changeSessionNotes.errors;

export function useChangeSessionNotesMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
