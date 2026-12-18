import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useStartNpcCharacterMutation as Mutation } from './__generated__/useStartNpcCharacterMutation.graphql';

const mutation = graphql`
  mutation useStartNpcCharacterMutation($input: StartNpcCharacterInput!) {
    startNpcCharacter(input: $input) {
      character {
        id
        name
        status
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.startNpcCharacter.errors;

export function useStartNpcCharacterMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
