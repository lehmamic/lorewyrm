import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRestoreNotificationsMutation as Mutation } from './__generated__/useRestoreNotificationsMutation.graphql';

const mutation = graphql`
  mutation useRestoreNotificationsMutation($input: RestoreNotificationsInput!) {
    restoreNotifications(input: $input) {
      notificationIds
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.restoreNotifications.errors;

export function useRestoreNotificationsMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
