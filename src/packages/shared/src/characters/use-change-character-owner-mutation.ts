import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeCharacterOwnerMutation as Mutation } from './__generated__/useChangeCharacterOwnerMutation.graphql';

const mutation = graphql`
  mutation useChangeCharacterOwnerMutation($input: ChangeCharacterOwnerInput!) {
    changeCharacterOwner(input: $input) {
      character {
        id
        viewerCanChangeOwner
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

const errorsOf = (response: Mutation['response']) => response.changeCharacterOwner.errors;

export function useChangeCharacterOwnerMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
