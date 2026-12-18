import { graphql } from 'react-relay';
import type { RecordSourceSelectorProxy } from 'relay-runtime';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useCreateEncounterMutation as Mutation } from './__generated__/useCreateEncounterMutation.graphql';
import { addEncounterToCampaign } from './encounter-store';

const mutation = graphql`
  mutation useCreateEncounterMutation($input: CreateEncounterInput!, $locale: String!) {
    createEncounter(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.createEncounter.errors;

const updater = (store: RecordSourceSelectorProxy<Mutation['response']>) =>
  addEncounterToCampaign(store, store.getRootField('createEncounter')?.getLinkedRecord('encounter'));

export function useCreateEncounterMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf, { updater });
}
