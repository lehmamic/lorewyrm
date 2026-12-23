import { graphql } from 'react-relay';

import { invalidateStore } from '../relay/invalidate-store';
import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRestoreContentPackMutation as Mutation } from './__generated__/useRestoreContentPackMutation.graphql';

const mutation = graphql`
  mutation useRestoreContentPackMutation($id: ID!) {
    restoreContentPack(input: { id: $id }) {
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

const errorsOf = (response: Mutation['response']) => response.restoreContentPack.errors;

export function useRestoreContentPackMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf, { updater: invalidateStore });
}
