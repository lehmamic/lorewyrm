import { graphql } from 'react-relay';
import type { RecordSourceSelectorProxy } from 'relay-runtime';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useRestoreEncounterMutation as Mutation } from './__generated__/useRestoreEncounterMutation.graphql';
import { addEncounterToCampaign } from './encounter-store';

const mutation = graphql`
  mutation useRestoreEncounterMutation($input: RestoreEncounterInput!, $locale: String!) {
    restoreEncounter(input: $input) {
      encounter {
        id
        campaignId
        ...encounterFields
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.restoreEncounter.errors;

const updater = (store: RecordSourceSelectorProxy<Mutation['response']>) =>
  addEncounterToCampaign(store, store.getRootField('restoreEncounter')?.getLinkedRecord('encounter'));

export function useRestoreEncounterMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf, { updater });
}
