import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeCombatantLootMutation as Mutation } from './__generated__/useChangeCombatantLootMutation.graphql';

const mutation = graphql`
  mutation useChangeCombatantLootMutation($input: ChangeCombatantLootInput!, $locale: String!) {
    changeCombatantLoot(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.changeCombatantLoot.errors;

export function useChangeCombatantLootMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
