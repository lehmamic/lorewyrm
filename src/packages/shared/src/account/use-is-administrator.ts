import { useEffect, useState } from 'react';
import { fetchQuery, graphql, useRelayEnvironment } from 'react-relay';

import type { useIsAdministratorQuery } from './__generated__/useIsAdministratorQuery.graphql';

const roleQuery = graphql`
  query useIsAdministratorQuery {
    viewer {
      id
      isAdministrator
    }
  }
`;

export function useIsAdministrator(): boolean {
  const environment = useRelayEnvironment();
  const [isAdministrator, setIsAdministrator] = useState(false);

  useEffect(() => {
    const subscription = fetchQuery<useIsAdministratorQuery>(
      environment,
      roleQuery,
      {},
      { fetchPolicy: 'store-or-network' },
    ).subscribe({
      next: ({ viewer }) => setIsAdministrator(viewer.isAdministrator),
      error: () => setIsAdministrator(false),
    });

    return () => subscription.unsubscribe();
  }, [environment]);

  return isAdministrator;
}
