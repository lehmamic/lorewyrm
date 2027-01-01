import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useAddCharacterAdditionMutation as Mutation } from './__generated__/useAddCharacterAdditionMutation.graphql';

const mutation = graphql`
  mutation useAddCharacterAdditionMutation($input: AddCharacterAdditionInput!, $locale: String!) {
    addCharacterAddition(input: $input) {
      isAdded
      character {
        id
        play
        ...characterFields
        isCalculationOutdated
        calculation {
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
        additions {
          entryId
          role
          note
          isFromGameMaster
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

const errorsOf = (response: Mutation['response']) => response.addCharacterAddition.errors;

export function useAddCharacterAdditionMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
