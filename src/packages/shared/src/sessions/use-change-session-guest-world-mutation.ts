import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeSessionGuestWorldMutation as Mutation } from './__generated__/useChangeSessionGuestWorldMutation.graphql';

const mutation = graphql`
  mutation useChangeSessionGuestWorldMutation($input: ChangeSessionGuestWorldInput!) {
    changeSessionGuestWorld(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.changeSessionGuestWorld.errors;

export function useChangeSessionGuestWorldMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
