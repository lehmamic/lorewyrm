import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRenameEncounterMutation as Mutation } from './__generated__/useRenameEncounterMutation.graphql';

const mutation = graphql`
  mutation useRenameEncounterMutation($input: RenameEncounterInput!, $locale: String!) {
    renameEncounter(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.renameEncounter.errors;

export function useRenameEncounterMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
