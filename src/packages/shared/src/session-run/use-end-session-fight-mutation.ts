import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useEndSessionFightMutation as Mutation } from './__generated__/useEndSessionFightMutation.graphql';

const mutation = graphql`
  mutation useEndSessionFightMutation($input: EndSessionFightInput!) {
    endSessionFight(input: $input) {
      session {
        id
        ...sessionRunFields
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.endSessionFight.errors;

export function useEndSessionFightMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
