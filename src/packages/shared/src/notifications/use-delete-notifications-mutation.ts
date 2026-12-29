import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useDeleteNotificationsMutation as Mutation } from './__generated__/useDeleteNotificationsMutation.graphql';

const mutation = graphql`
  mutation useDeleteNotificationsMutation($input: DeleteNotificationsInput!) {
    deleteNotifications(input: $input) {
      notificationIds
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.deleteNotifications.errors;

export function useDeleteNotificationsMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
