import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeCharacterNameMutation as Mutation } from './__generated__/useChangeCharacterNameMutation.graphql';

const mutation = graphql`
  mutation useChangeCharacterNameMutation($input: ChangeCharacterNameInput!) {
    changeCharacterName(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.changeCharacterName.errors;

export function useChangeCharacterNameMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
