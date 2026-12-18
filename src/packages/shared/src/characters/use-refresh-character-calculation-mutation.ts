import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRefreshCharacterCalculationMutation as Mutation } from './__generated__/useRefreshCharacterCalculationMutation.graphql';

const mutation = graphql`
  mutation useRefreshCharacterCalculationMutation($input: RefreshCharacterCalculationInput!, $locale: String!) {
    refreshCharacterCalculation(input: $input) {
      character {
        id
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

const errorsOf = (response: Mutation['response']) => response.refreshCharacterCalculation.errors;

export function useRefreshCharacterCalculationMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
