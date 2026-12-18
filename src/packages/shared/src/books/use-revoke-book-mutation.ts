import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRevokeBookMutation as Mutation } from './__generated__/useRevokeBookMutation.graphql';

const mutation = graphql`
  mutation useRevokeBookMutation($userId: ID!, $bookId: ID!) {
    revokeBook(input: { userId: $userId, bookId: $bookId }) {
      bookOwner {
        id
        bookIds
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.revokeBook.errors;

export function useRevokeBookMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
