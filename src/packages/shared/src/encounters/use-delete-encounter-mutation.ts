import { useMemo } from 'react';
import { graphql } from 'react-relay';
import type { RecordSourceSelectorProxy } from 'relay-runtime';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useDeleteEncounterMutation as Mutation } from './__generated__/useDeleteEncounterMutation.graphql';
import { removeEncounterFromCampaign } from './encounter-store';

const mutation = graphql`
  mutation useDeleteEncounterMutation($input: DeleteEncounterInput!) {
    deleteEncounter(input: $input) {
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.deleteEncounter.errors;

export function useDeleteEncounterMutation(campaignId: string, encounterId: string) {
  const config = useMemo(
    () => ({
      updater: (
        store: RecordSourceSelectorProxy<Mutation['response']>,
        data: Mutation['response'] | null | undefined,
      ) => {
        if (data && !data.deleteEncounter.errors?.length) {
          removeEncounterFromCampaign(store, campaignId, encounterId);
        }
      },
    }),
    [campaignId, encounterId],
  );

  return usePromiseMutation<Mutation>(mutation, errorsOf, config);
}
