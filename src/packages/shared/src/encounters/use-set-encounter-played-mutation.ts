import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useSetEncounterPlayedMutation as Mutation } from './__generated__/useSetEncounterPlayedMutation.graphql';

const mutation = graphql`
  mutation useSetEncounterPlayedMutation($input: SetEncounterPlayedInput!, $locale: String!) {
    setEncounterPlayed(input: $input) {
      encounter {
        id
        ...encounterFields
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.setEncounterPlayed.errors;

export function useSetEncounterPlayedMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
