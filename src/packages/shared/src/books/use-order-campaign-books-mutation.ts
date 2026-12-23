import { graphql } from 'react-relay';

import { invalidateStore } from '../relay/invalidate-store';
import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useOrderCampaignBooksMutation as Mutation } from './__generated__/useOrderCampaignBooksMutation.graphql';

const mutation = graphql`
  mutation useOrderCampaignBooksMutation($campaignId: ID!, $bookIds: [ID!]!, $locale: String!) {
    orderCampaignBooks(input: { campaignId: $campaignId, bookIds: $bookIds }) {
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

const errorsOf = (response: Mutation['response']) => response.orderCampaignBooks.errors;

export function useOrderCampaignBooksMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf, { updater: invalidateStore });
}
