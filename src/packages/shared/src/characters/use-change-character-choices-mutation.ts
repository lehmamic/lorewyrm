import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeCharacterChoicesMutation as Mutation } from './__generated__/useChangeCharacterChoicesMutation.graphql';

const mutation = graphql`
  mutation useChangeCharacterChoicesMutation($input: ChangeCharacterChoicesInput!, $locale: String!) {
    changeCharacterChoices(input: $input) {
      character {
        id
        state
        play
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

const errorsOf = (response: Mutation['response']) => response.changeCharacterChoices.errors;

export function useChangeCharacterChoicesMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
