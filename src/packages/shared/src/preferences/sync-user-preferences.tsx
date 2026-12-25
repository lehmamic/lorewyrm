import { useEffect } from 'react';
import { fetchQuery, graphql, useRelayEnvironment } from 'react-relay';

import type { syncUserPreferencesQuery } from './__generated__/syncUserPreferencesQuery.graphql';
import { useUserPreferences } from './user-preferences-context';

const preferencesQuery = graphql`
  query syncUserPreferencesQuery {
    myPreferences {
      theme
      locale
      studioHintDismissed
      measurementSystem
      paperFormat
    }
  }
`;

export function SyncUserPreferences() {
  const environment = useRelayEnvironment();
  const { adoptSaved } = useUserPreferences();

  useEffect(() => {
    const subscription = fetchQuery<syncUserPreferencesQuery>(environment, preferencesQuery, {}).subscribe({
      next: ({ myPreferences }) => adoptSaved(myPreferences),
      error: () => undefined,
    });

    return () => subscription.unsubscribe();
  }, [adoptSaved, environment]);

  return null;
}
