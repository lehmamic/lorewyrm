import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeCharacterSecretMutation as Mutation } from './__generated__/useChangeCharacterSecretMutation.graphql';

const mutation = graphql`
  mutation useChangeCharacterSecretMutation($input: ChangeCharacterSecretInput!) {
    changeCharacterSecret(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.changeCharacterSecret.errors;

export function useChangeCharacterSecretMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
