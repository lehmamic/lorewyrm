import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useFixSessionDateMutation as Mutation } from './__generated__/useFixSessionDateMutation.graphql';

const mutation = graphql`
  mutation useFixSessionDateMutation($input: FixSessionDateInput!) {
    fixSessionDate(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.fixSessionDate.errors;

export function useFixSessionDateMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
