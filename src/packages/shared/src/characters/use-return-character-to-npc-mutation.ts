import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useReturnCharacterToNpcMutation as Mutation } from './__generated__/useReturnCharacterToNpcMutation.graphql';

const mutation = graphql`
  mutation useReturnCharacterToNpcMutation($input: ReturnCharacterToNpcInput!) {
    returnCharacterToNpc(input: $input) {
      character {
        id
        npcArticleId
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

const errorsOf = (response: Mutation['response']) => response.returnCharacterToNpc.errors;

export function useReturnCharacterToNpcMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
