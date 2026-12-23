import { graphql } from 'react-relay';

import { invalidateStore } from '../relay/invalidate-store';
import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useLockCampaignBookMutation as Mutation } from './__generated__/useLockCampaignBookMutation.graphql';

const mutation = graphql`
  mutation useLockCampaignBookMutation($campaignId: ID!, $bookId: ID!, $locale: String!) {
    lockCampaignBook(input: { campaignId: $campaignId, bookId: $bookId }) {
      campaign {
        ...campaignBooksSection_campaign @arguments(locale: $locale)
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.lockCampaignBook.errors;

export function useLockCampaignBookMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf, { updater: invalidateStore });
}
