import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeCharacterStatusMutation as Mutation } from './__generated__/useChangeCharacterStatusMutation.graphql';

const mutation = graphql`
  mutation useChangeCharacterStatusMutation($input: ChangeCharacterStatusInput!) {
    changeCharacterStatus(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.changeCharacterStatus.errors;

export function useChangeCharacterStatusMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
