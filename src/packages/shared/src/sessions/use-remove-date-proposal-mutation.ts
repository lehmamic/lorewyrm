import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRemoveDateProposalMutation as Mutation } from './__generated__/useRemoveDateProposalMutation.graphql';

const mutation = graphql`
  mutation useRemoveDateProposalMutation($input: RemoveDateProposalInput!) {
    removeDateProposal(input: $input) {
      session {
        id
        ...sessionFields
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.removeDateProposal.errors;

export function useRemoveDateProposalMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
