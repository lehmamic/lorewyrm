import { useMemo } from 'react';
import { graphql } from 'react-relay';
import type { RecordSourceSelectorProxy } from 'relay-runtime';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useCreateCharacterSecretMutation as Mutation } from './__generated__/useCreateCharacterSecretMutation.graphql';

const mutation = graphql`
  mutation useCreateCharacterSecretMutation($input: CreateCharacterSecretInput!) {
    createCharacterSecret(input: $input) {
      characterSecret {
        id
        ...characterSecretFields
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.createCharacterSecret.errors;

export function useCreateCharacterSecretMutation(characterId: string) {
  const config = useMemo(
    () => ({
      updater: (store: RecordSourceSelectorProxy<Mutation['response']>) => {
        const secret = store.getRootField('createCharacterSecret')?.getLinkedRecord('characterSecret');
        const character = store.get(characterId);
        const secrets = character?.getLinkedRecords('secrets');

        if (secret && character && secrets) {
          character.setLinkedRecords([...secrets, secret], 'secrets');
        }
      },
    }),
    [characterId],
  );

  return usePromiseMutation<Mutation>(mutation, errorsOf, config);
}
