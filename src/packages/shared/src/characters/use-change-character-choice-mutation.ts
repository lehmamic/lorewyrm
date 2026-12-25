import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeCharacterChoiceMutation as Mutation } from './__generated__/useChangeCharacterChoiceMutation.graphql';

const mutation = graphql`
  mutation useChangeCharacterChoiceMutation($input: ChangeCharacterChoiceInput!, $locale: String!) {
    changeCharacterChoice(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.changeCharacterChoice.errors;

export function useChangeCharacterChoiceMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
