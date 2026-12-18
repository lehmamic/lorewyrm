import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useTransferWorldOwnershipMutation as Mutation } from './__generated__/useTransferWorldOwnershipMutation.graphql';

const mutation = graphql`
  mutation useTransferWorldOwnershipMutation($id: ID!, $newOwnerId: ID!) {
    transferWorldOwnership(input: { id: $id, newOwnerId: $newOwnerId }) {
      world {
        id
        viewerRole
        viewerCanEdit
        viewerCanDelete
        ...worldMembers_world
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.transferWorldOwnership.errors;

export function useTransferWorldOwnershipMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
