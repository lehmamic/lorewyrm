import { graphql } from 'react-relay';

import { invalidateStore } from '../relay/invalidate-store';
import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useUnlockCampaignBookMutation as Mutation } from './__generated__/useUnlockCampaignBookMutation.graphql';

const mutation = graphql`
  mutation useUnlockCampaignBookMutation($campaignId: ID!, $bookId: ID!, $locale: String!) {
    unlockCampaignBook(input: { campaignId: $campaignId, bookId: $bookId }) {
      campaign {
        id
        books(locale: $locale) {
          ...campaignBookRow_book
        }
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.unlockCampaignBook.errors;

export function useUnlockCampaignBookMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf, { updater: invalidateStore });
}
