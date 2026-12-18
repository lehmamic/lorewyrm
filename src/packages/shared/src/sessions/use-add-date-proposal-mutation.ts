import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useAddDateProposalMutation as Mutation } from './__generated__/useAddDateProposalMutation.graphql';

const mutation = graphql`
  mutation useAddDateProposalMutation($input: AddDateProposalInput!) {
    addDateProposal(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.addDateProposal.errors;

export function useAddDateProposalMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
