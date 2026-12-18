import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useAssignBookMutation as Mutation } from './__generated__/useAssignBookMutation.graphql';

const mutation = graphql`
  mutation useAssignBookMutation($userId: ID!, $bookId: ID!) {
    assignBook(input: { userId: $userId, bookId: $bookId }) {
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

const errorsOf = (response: Mutation['response']) => response.assignBook.errors;

export function useAssignBookMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
