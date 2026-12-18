import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useMarkNotificationsReadMutation as Mutation } from './__generated__/useMarkNotificationsReadMutation.graphql';

const mutation = graphql`
  mutation useMarkNotificationsReadMutation($input: MarkNotificationsReadInput!) {
    markNotificationsRead(input: $input) {
      notifications {
        id
        isRead
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.markNotificationsRead.errors;

export function useMarkNotificationsReadMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
