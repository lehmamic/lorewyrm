import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useProposeDateMutation as Mutation } from './__generated__/useProposeDateMutation.graphql';

const mutation = graphql`
  mutation useProposeDateMutation($input: ProposeDateInput!) {
    proposeDate(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.proposeDate.errors;

export function useProposeDateMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
