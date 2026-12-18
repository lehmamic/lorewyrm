import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeSessionScenesMutation as Mutation } from './__generated__/useChangeSessionScenesMutation.graphql';

const mutation = graphql`
  mutation useChangeSessionScenesMutation($input: ChangeSessionScenesInput!) {
    changeSessionScenes(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.changeSessionScenes.errors;

export function useChangeSessionScenesMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
