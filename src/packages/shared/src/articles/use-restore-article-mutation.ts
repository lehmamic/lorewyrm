import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRestoreArticleMutation as Mutation } from './__generated__/useRestoreArticleMutation.graphql';

const mutation = graphql`
  mutation useRestoreArticleMutation($id: ID!) {
    restoreArticle(input: { id: $id }) {
      article {
        id
        ...articleDocument_article
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.restoreArticle.errors;

export function useRestoreArticleMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
