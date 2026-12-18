import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeEncounterParticipantsMutation as Mutation } from './__generated__/useChangeEncounterParticipantsMutation.graphql';

const mutation = graphql`
  mutation useChangeEncounterParticipantsMutation($input: ChangeEncounterParticipantsInput!, $locale: String!) {
    changeEncounterParticipants(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.changeEncounterParticipants.errors;

export function useChangeEncounterParticipantsMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
