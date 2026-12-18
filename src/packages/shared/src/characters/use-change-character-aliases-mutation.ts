import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeCharacterAliasesMutation as Mutation } from './__generated__/useChangeCharacterAliasesMutation.graphql';

const mutation = graphql`
  mutation useChangeCharacterAliasesMutation($input: ChangeCharacterAliasesInput!) {
    changeCharacterAliases(input: $input) {
      character {
        id
        ...characterAliases_character
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.changeCharacterAliases.errors;

export function useChangeCharacterAliasesMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
