import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useSetArticleReleaseMutation as Mutation } from './__generated__/useSetArticleReleaseMutation.graphql';

const mutation = graphql`
  mutation useSetArticleReleaseMutation($id: ID!, $isReleased: Boolean!) {
    setArticleRelease(input: { id: $id, isReleased: $isReleased }) {
      article {
        id
        isReleased
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.setArticleRelease.errors;

export function useSetArticleReleaseMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
