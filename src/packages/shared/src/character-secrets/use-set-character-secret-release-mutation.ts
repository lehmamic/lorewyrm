import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useSetCharacterSecretReleaseMutation as Mutation } from './__generated__/useSetCharacterSecretReleaseMutation.graphql';

const mutation = graphql`
  mutation useSetCharacterSecretReleaseMutation($input: SetCharacterSecretReleaseInput!) {
    setCharacterSecretRelease(input: $input) {
      characterSecret {
        id
        ...characterSecretFields
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.setCharacterSecretRelease.errors;

export function useSetCharacterSecretReleaseMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
