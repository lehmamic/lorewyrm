import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRefreshCharacterCalculationMutation as Mutation } from './__generated__/useRefreshCharacterCalculationMutation.graphql';

const mutation = graphql`
  mutation useRefreshCharacterCalculationMutation($input: RefreshCharacterCalculationInput!, $locale: String!) {
    refreshCharacterCalculation(input: $input) {
      character {
        id
        isCalculationOutdated
        calculation {
          pluginVersion
          stats
          rolls(locale: $locale)
        }
        lockedOptions(locale: $locale) {
          entryId
          name
          books
          isChosen
          isItem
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
