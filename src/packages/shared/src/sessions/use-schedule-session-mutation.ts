import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useScheduleSessionMutation as Mutation } from './__generated__/useScheduleSessionMutation.graphql';

const mutation = graphql`
  mutation useScheduleSessionMutation($input: ScheduleSessionInput!) {
    scheduleSession(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.scheduleSession.errors;

export function useScheduleSessionMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
