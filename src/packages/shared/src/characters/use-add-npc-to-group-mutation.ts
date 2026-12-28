import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useAddNpcToGroupMutation as Mutation } from './__generated__/useAddNpcToGroupMutation.graphql';

const mutation = graphql`
  mutation useAddNpcToGroupMutation($input: AddNpcToGroupInput!) {
    addNpcToGroup(input: $input) {
      character {
        id
        name
        viewerIsOwner
        owner {
          userId
        }
        ...characterFields
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.addNpcToGroup.errors;

export function useAddNpcToGroupMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
