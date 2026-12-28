import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useSetArticleNpcMutation as Mutation } from './__generated__/useSetArticleNpcMutation.graphql';

const mutation = graphql`
  mutation useSetArticleNpcMutation($input: SetArticleNpcInput!) {
    setArticleNpc(input: $input) {
      article {
        id
        ...useAssignedNpcs_article
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.setArticleNpc.errors;

export function useSetArticleNpcMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
