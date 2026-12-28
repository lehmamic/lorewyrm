import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useAnswerNpcReturnMutation as Mutation } from './__generated__/useAnswerNpcReturnMutation.graphql';

const mutation = graphql`
  mutation useAnswerNpcReturnMutation($input: AnswerNpcReturnInput!) {
    answerNpcReturn(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.answerNpcReturn.errors;

export function useAnswerNpcReturnMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
