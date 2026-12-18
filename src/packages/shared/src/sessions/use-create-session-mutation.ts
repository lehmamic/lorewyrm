import { graphql } from 'react-relay';
import type { RecordSourceSelectorProxy } from 'relay-runtime';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useCreateSessionMutation as Mutation } from './__generated__/useCreateSessionMutation.graphql';

const mutation = graphql`
  mutation useCreateSessionMutation($input: CreateSessionInput!) {
    createSession(input: $input) {
      session {
        id
        ...sessionFields
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.createSession.errors;

const addToCampaign = (store: RecordSourceSelectorProxy<Mutation['response']>) => {
  const session = store.getRootField('createSession')?.getLinkedRecord('session');
  const campaignId = session?.getLinkedRecord('campaign')?.getValue('campaignId');
  const campaign = typeof campaignId === 'string' ? store.get(campaignId) : null;
  const sessions = campaign?.getLinkedRecords('sessions');

  if (session && campaign && sessions) {
    campaign.setLinkedRecords([...sessions, session], 'sessions');
  }
};

export function useCreateSessionMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf, { updater: addToCampaign });
}
