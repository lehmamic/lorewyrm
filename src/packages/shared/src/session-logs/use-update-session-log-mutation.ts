import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useUpdateSessionLogMutation as Mutation } from './__generated__/useUpdateSessionLogMutation.graphql';

const mutation = graphql`
  mutation useUpdateSessionLogMutation($input: UpdateSessionLogInput!) {
    updateSessionLog(input: $input) {
      sessionLog {
        id
        ...sessionLogEntry_log
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.updateSessionLog.errors;

export function useUpdateSessionLogMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
