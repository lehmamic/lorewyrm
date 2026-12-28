import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useWithdrawNpcReturnMutation as Mutation } from './__generated__/useWithdrawNpcReturnMutation.graphql';

const mutation = graphql`
  mutation useWithdrawNpcReturnMutation($input: WithdrawNpcReturnInput!) {
    withdrawNpcReturn(input: $input) {
      character {
        id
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

const errorsOf = (response: Mutation['response']) => response.withdrawNpcReturn.errors;

export function useWithdrawNpcReturnMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
