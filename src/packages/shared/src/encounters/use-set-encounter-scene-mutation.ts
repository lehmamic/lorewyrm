import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useSetEncounterSceneMutation as Mutation } from './__generated__/useSetEncounterSceneMutation.graphql';

const mutation = graphql`
  mutation useSetEncounterSceneMutation($input: SetEncounterSceneInput!, $locale: String!) {
    setEncounterScene(input: $input) {
      encounter {
        id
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

const errorsOf = (response: Mutation['response']) => response.setEncounterScene.errors;

export function useSetEncounterSceneMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
