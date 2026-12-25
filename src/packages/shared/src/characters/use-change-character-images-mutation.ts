import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeCharacterImagesMutation as Mutation } from './__generated__/useChangeCharacterImagesMutation.graphql';

const mutation = graphql`
  mutation useChangeCharacterImagesMutation($input: ChangeCharacterImagesInput!) {
    changeCharacterImages(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.changeCharacterImages.errors;

export function useChangeCharacterImagesMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
