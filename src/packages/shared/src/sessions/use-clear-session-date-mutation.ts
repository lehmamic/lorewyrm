import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useClearSessionDateMutation as Mutation } from './__generated__/useClearSessionDateMutation.graphql';

const mutation = graphql`
  mutation useClearSessionDateMutation($input: ClearSessionDateInput!) {
    clearSessionDate(input: $input) {
      session {
        id
        ...sessionFields
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.clearSessionDate.errors;

export function useClearSessionDateMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
