import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeCharacterPlayMutation as Mutation } from './__generated__/useChangeCharacterPlayMutation.graphql';

const mutation = graphql`
  mutation useChangeCharacterPlayMutation($input: ChangeCharacterPlayInput!, $locale: String!) {
    changeCharacterPlay(input: $input) {
      character {
        id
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

const errorsOf = (response: Mutation['response']) => response.changeCharacterPlay.errors;

export function useChangeCharacterPlayMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
