import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeCharacterDetailsMutation as Mutation } from './__generated__/useChangeCharacterDetailsMutation.graphql';

const mutation = graphql`
  mutation useChangeCharacterDetailsMutation($input: ChangeCharacterDetailsInput!, $locale: String!) {
    changeCharacterDetails(input: $input) {
      character {
        id
        state
        isCalculationOutdated
        calculation {
          pluginVersion
          stats
          rolls(locale: $locale)
        }
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.changeCharacterDetails.errors;

export function useChangeCharacterDetailsMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
