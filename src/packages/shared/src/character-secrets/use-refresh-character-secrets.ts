import { useCallback } from 'react';
import { fetchQuery, graphql, useRelayEnvironment } from 'react-relay';

import type { useRefreshCharacterSecretsQuery } from './__generated__/useRefreshCharacterSecretsQuery.graphql';

const query = graphql`
  query useRefreshCharacterSecretsQuery($characterId: ID!) {
    character(id: $characterId) {
      id
      secrets {
        id
        ...characterSecretFields
      }
    }
  }
`;

// In the background: when it fails, the page keeps what it shows
export function useRefreshCharacterSecrets() {
  const environment = useRelayEnvironment();

  return useCallback(
    (characterId: string) =>
      void fetchQuery<useRefreshCharacterSecretsQuery>(environment, query, { characterId })
        .toPromise()
        .catch(() => undefined),
    [environment],
  );
}
