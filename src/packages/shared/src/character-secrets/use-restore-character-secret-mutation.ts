import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRestoreCharacterSecretMutation as Mutation } from './__generated__/useRestoreCharacterSecretMutation.graphql';

const mutation = graphql`
  mutation useRestoreCharacterSecretMutation($input: RestoreCharacterSecretInput!) {
    restoreCharacterSecret(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.restoreCharacterSecret.errors;

export function useRestoreCharacterSecretMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
