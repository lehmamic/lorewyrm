import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useStartSessionFightMutation as Mutation } from './__generated__/useStartSessionFightMutation.graphql';

const mutation = graphql`
  mutation useStartSessionFightMutation($input: StartSessionFightInput!) {
    startSessionFight(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.startSessionFight.errors;

export function useStartSessionFightMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
