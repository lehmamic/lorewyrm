import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useAddSessionFightersMutation as Mutation } from './__generated__/useAddSessionFightersMutation.graphql';

const mutation = graphql`
  mutation useAddSessionFightersMutation($input: AddSessionFightersInput!) {
    addSessionFighters(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.addSessionFighters.errors;

export function useAddSessionFightersMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
