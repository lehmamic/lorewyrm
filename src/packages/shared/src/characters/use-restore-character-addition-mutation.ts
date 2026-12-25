import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRestoreCharacterAdditionMutation as Mutation } from './__generated__/useRestoreCharacterAdditionMutation.graphql';

const mutation = graphql`
  mutation useRestoreCharacterAdditionMutation($input: RestoreCharacterAdditionInput!, $locale: String!) {
    restoreCharacterAddition(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.restoreCharacterAddition.errors;

export function useRestoreCharacterAdditionMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
