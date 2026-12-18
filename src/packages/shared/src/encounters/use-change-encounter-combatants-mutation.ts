import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeEncounterCombatantsMutation as Mutation } from './__generated__/useChangeEncounterCombatantsMutation.graphql';

const mutation = graphql`
  mutation useChangeEncounterCombatantsMutation($input: ChangeEncounterCombatantsInput!, $locale: String!) {
    changeEncounterCombatants(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.changeEncounterCombatants.errors;

export function useChangeEncounterCombatantsMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
