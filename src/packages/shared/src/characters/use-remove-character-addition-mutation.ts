import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRemoveCharacterAdditionMutation as Mutation } from './__generated__/useRemoveCharacterAdditionMutation.graphql';

const mutation = graphql`
  mutation useRemoveCharacterAdditionMutation($input: RemoveCharacterAdditionInput!, $locale: String!) {
    removeCharacterAddition(input: $input) {
      character {
        id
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

const errorsOf = (response: Mutation['response']) => response.removeCharacterAddition.errors;

export function useRemoveCharacterAdditionMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
