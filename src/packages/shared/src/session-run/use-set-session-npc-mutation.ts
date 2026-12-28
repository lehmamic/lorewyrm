import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useSetSessionNpcMutation as Mutation } from './__generated__/useSetSessionNpcMutation.graphql';

// The whole run only for its first change, so that an answer never replaces unsaved path or notes
const mutation = graphql`
  mutation useSetSessionNpcMutation($input: SetSessionNpcInput!, $isFirstOfRun: Boolean!) {
    setSessionNpc(input: $input) {
      session {
        id
        ...useSessionNpcs_session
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

const errorsOf = (response: Mutation['response']) => response.setSessionNpc.errors;

export function useSetSessionNpcMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
