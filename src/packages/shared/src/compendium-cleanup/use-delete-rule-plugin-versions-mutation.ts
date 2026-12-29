import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useDeleteRulePluginVersionsMutation as Mutation } from './__generated__/useDeleteRulePluginVersionsMutation.graphql';

const mutation = graphql`
  mutation useDeleteRulePluginVersionsMutation($ids: [String!]!) {
    deleteRulePluginVersions(input: { ids: $ids }) {
      cleanupResult {
        cleanupId
        deleted
        kept
      }
    }
  }
`;

const errorsOf = () => null;

export function useDeleteRulePluginVersionsMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
