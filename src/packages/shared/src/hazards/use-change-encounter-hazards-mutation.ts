import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeEncounterHazardsMutation as Mutation } from './__generated__/useChangeEncounterHazardsMutation.graphql';

const mutation = graphql`
  mutation useChangeEncounterHazardsMutation($input: ChangeEncounterHazardsInput!, $locale: String!) {
    changeEncounterHazards(input: $input) {
      encounter {
        id
        ...encounterFields
        ...useEncounterHazards_encounter
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.changeEncounterHazards.errors;

export function useChangeEncounterHazardsMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
