import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useDeleteArticleMutation as Mutation } from './__generated__/useDeleteArticleMutation.graphql';

const mutation = graphql`
  mutation useDeleteArticleMutation($id: ID!) {
    deleteArticle(input: { id: $id }) {
      id
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.deleteArticle.errors;

export function useDeleteArticleMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
