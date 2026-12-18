import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useAssignCharacterMutation as Mutation } from './__generated__/useAssignCharacterMutation.graphql';

const mutation = graphql`
  mutation useAssignCharacterMutation($input: AssignCharacterInput!) {
    assignCharacter(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.assignCharacter.errors;

export function useAssignCharacterMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
