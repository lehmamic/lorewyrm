import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeSessionFightMutation as Mutation } from './__generated__/useChangeSessionFightMutation.graphql';

const mutation = graphql`
  mutation useChangeSessionFightMutation($input: ChangeSessionFightInput!) {
    changeSessionFight(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.changeSessionFight.errors;

export function useChangeSessionFightMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
