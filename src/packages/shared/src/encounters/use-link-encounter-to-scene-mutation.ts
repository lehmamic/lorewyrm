import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useLinkEncounterToSceneMutation as Mutation } from './__generated__/useLinkEncounterToSceneMutation.graphql';

const mutation = graphql`
  mutation useLinkEncounterToSceneMutation($input: LinkEncounterToSceneInput!, $locale: String!) {
    linkEncounterToScene(input: $input) {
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

const errorsOf = (response: Mutation['response']) => response.linkEncounterToScene.errors;

export function useLinkEncounterToSceneMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
