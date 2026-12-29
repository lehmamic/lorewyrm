import { useMemo } from 'react';
import { graphql } from 'react-relay';
import type { RecordSourceSelectorProxy } from 'relay-runtime';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useDeleteCharacterSecretMutation as Mutation } from './__generated__/useDeleteCharacterSecretMutation.graphql';

const mutation = graphql`
  mutation useDeleteCharacterSecretMutation($input: DeleteCharacterSecretInput!) {
    deleteCharacterSecret(input: $input) {
      id
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.deleteCharacterSecret.errors;

export function useDeleteCharacterSecretMutation(characterId: string) {
  const config = useMemo(
    () => ({
      updater: (
        store: RecordSourceSelectorProxy<Mutation['response']>,
        data: Mutation['response'] | null | undefined,
      ) => {
        const deletedId = data?.deleteCharacterSecret.id;
        const character = store.get(characterId);
        const secrets = character?.getLinkedRecords('secrets');

        if (deletedId && character && secrets) {
          character.setLinkedRecords(
            secrets.filter((secret) => secret?.getDataID() !== deletedId),
            'secrets',
          );
        }
      },
    }),
    [characterId],
  );

  return usePromiseMutation<Mutation>(mutation, errorsOf, config);
}
