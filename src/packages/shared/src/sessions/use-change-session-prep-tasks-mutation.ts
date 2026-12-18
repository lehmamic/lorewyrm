import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeSessionPrepTasksMutation as Mutation } from './__generated__/useChangeSessionPrepTasksMutation.graphql';

const mutation = graphql`
  mutation useChangeSessionPrepTasksMutation($input: ChangeSessionPrepTasksInput!) {
    changeSessionPrepTasks(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.changeSessionPrepTasks.errors;

export function useChangeSessionPrepTasksMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
