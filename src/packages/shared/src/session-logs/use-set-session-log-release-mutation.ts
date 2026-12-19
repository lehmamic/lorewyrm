import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useSetSessionLogReleaseMutation as Mutation } from './__generated__/useSetSessionLogReleaseMutation.graphql';

const mutation = graphql`
  mutation useSetSessionLogReleaseMutation($input: SetSessionLogReleaseInput!) {
    setSessionLogRelease(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.setSessionLogRelease.errors;

export function useSetSessionLogReleaseMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
