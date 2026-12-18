import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeSessionPathMutation as Mutation } from './__generated__/useChangeSessionPathMutation.graphql';

const mutation = graphql`
  mutation useChangeSessionPathMutation($input: ChangeSessionPathInput!) {
    changeSessionPath(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.changeSessionPath.errors;

export function useChangeSessionPathMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
