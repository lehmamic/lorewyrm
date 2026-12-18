import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRestoreDateProposalMutation as Mutation } from './__generated__/useRestoreDateProposalMutation.graphql';

const mutation = graphql`
  mutation useRestoreDateProposalMutation($input: RestoreDateProposalInput!) {
    restoreDateProposal(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.restoreDateProposal.errors;

export function useRestoreDateProposalMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
