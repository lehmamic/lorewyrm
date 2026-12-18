import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useStartOwnCharacterMutation as Mutation } from './__generated__/useStartOwnCharacterMutation.graphql';

const mutation = graphql`
  mutation useStartOwnCharacterMutation($input: StartOwnCharacterInput!) {
    startOwnCharacter(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.startOwnCharacter.errors;

export function useStartOwnCharacterMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
