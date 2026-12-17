import { createBrowserRouter } from 'react-router';

import { AppRoot, createWorkerPluginHost } from '@dm-tool/shared';

import { useBffSession } from './auth/use-bff-session';
import { fetchGraphQL } from './relay/fetch-graphql';

export function App() {
  const session = useBffSession();

  return (
    <AppRoot
      title="Lorewyrm"
      session={session}
      fetchGraphQL={fetchGraphQL}
      createRouter={(routes) => createBrowserRouter(routes)}
      createPluginHost={createWorkerPluginHost}
    />
  );
}
