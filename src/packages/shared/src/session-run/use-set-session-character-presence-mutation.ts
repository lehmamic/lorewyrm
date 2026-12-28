import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useSetSessionCharacterPresenceMutation as Mutation } from './__generated__/useSetSessionCharacterPresenceMutation.graphql';

// The whole run only for its first change, so that an answer never replaces unsaved path or notes
const mutation = graphql`
  mutation useSetSessionCharacterPresenceMutation($input: SetSessionCharacterPresenceInput!, $isFirstOfRun: Boolean!) {
    setSessionCharacterPresence(input: $input) {
      session {
        id
        ...useSessionPresence_session
        ...sessionRunFields @include(if: $isFirstOfRun) @alias(as: "wholeRun")
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.setSessionCharacterPresence.errors;

export function useSetSessionCharacterPresenceMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
