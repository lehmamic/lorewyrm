import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useTransferCharacterMutation as Mutation } from './__generated__/useTransferCharacterMutation.graphql';

const mutation = graphql`
  mutation useTransferCharacterMutation($input: TransferCharacterInput!) {
    transferCharacter(input: $input) {
      character {
        id
        ...characterFields
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.transferCharacter.errors;

export function useTransferCharacterMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
