import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useSetArticleStatusMutation as Mutation } from './__generated__/useSetArticleStatusMutation.graphql';

const mutation = graphql`
  mutation useSetArticleStatusMutation($id: ID!, $status: ArticleStatus!) {
    setArticleStatus(input: { id: $id, status: $status }) {
      article {
        id
        status
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.setArticleStatus.errors;

export function useSetArticleStatusMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
