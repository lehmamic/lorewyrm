import { graphql } from 'react-relay';
import type { RecordSourceSelectorProxy } from 'relay-runtime';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useUpdateMyPreferencesMutation as Mutation } from './__generated__/useUpdateMyPreferencesMutation.graphql';

const mutation = graphql`
  mutation useUpdateMyPreferencesMutation($input: UpdateMyPreferencesInput!) {
    updateMyPreferences(input: $input) {
      preferences {
        theme
        locale
        studioHintDismissed
        measurementSystem
        paperFormat
        mutedMails
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.updateMyPreferences.errors;

// The payload is a record of its own, so the loaded preferences would keep their former list.
const updater = (store: RecordSourceSelectorProxy<Mutation['response']>) => {
  const saved = store.getRootField('updateMyPreferences')?.getLinkedRecord('preferences');
  if (saved) {
    store.getRoot().getLinkedRecord('myPreferences')?.setValue(saved.getValue('mutedMails'), 'mutedMails');
  }
};

export function useUpdateMyPreferencesMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf, { updater });
}
