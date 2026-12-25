import { graphql } from 'react-relay';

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

export function useUpdateMyPreferencesMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
