import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRenameSessionMutation as Mutation } from './__generated__/useRenameSessionMutation.graphql';

const mutation = graphql`
  mutation useRenameSessionMutation($input: RenameSessionInput!) {
    renameSession(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.renameSession.errors;

export function useRenameSessionMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
