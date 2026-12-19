import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useSetSessionLogSecretReleaseMutation as Mutation } from './__generated__/useSetSessionLogSecretReleaseMutation.graphql';

const mutation = graphql`
  mutation useSetSessionLogSecretReleaseMutation($input: SetSessionLogSecretReleaseInput!) {
    setSessionLogSecretRelease(input: $input) {
      sessionLog {
        id
        ...sessionLogEntry_log
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.setSessionLogSecretRelease.errors;

export function useSetSessionLogSecretReleaseMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
