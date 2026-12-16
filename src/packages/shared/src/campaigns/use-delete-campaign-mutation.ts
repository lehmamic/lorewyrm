import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useDeleteCampaignMutation as Mutation } from './__generated__/useDeleteCampaignMutation.graphql';

const mutation = graphql`
  mutation useDeleteCampaignMutation($id: ID!) {
    deleteCampaign(input: { id: $id }) {
      id
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.deleteCampaign.errors;

export function useDeleteCampaignMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
