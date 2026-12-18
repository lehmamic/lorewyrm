import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useLinkEncounterToSessionMutation as Mutation } from './__generated__/useLinkEncounterToSessionMutation.graphql';

const mutation = graphql`
  mutation useLinkEncounterToSessionMutation($input: LinkEncounterToSessionInput!, $locale: String!) {
    linkEncounterToSession(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.linkEncounterToSession.errors;

export function useLinkEncounterToSessionMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
