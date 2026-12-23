import { graphql } from 'react-relay';

import { invalidateStore } from '../relay/invalidate-store';
import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRetireContentPackMutation as Mutation } from './__generated__/useRetireContentPackMutation.graphql';

const mutation = graphql`
  mutation useRetireContentPackMutation($id: ID!) {
    retireContentPack(input: { id: $id }) {
      contentPack {
        id
        retiredAt
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.retireContentPack.errors;

export function useRetireContentPackMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf, { updater: invalidateStore });
}
