import { createBrowserRouter } from 'react-router';

import { createWorkerPluginHost } from '@lorewyrm/plugin-host-worker';
import { AppRoot } from '@lorewyrm/shared';

import { useBffSession } from './auth/use-bff-session';
import { createWebPlatform } from './platform/create-web-platform';
import { fetchGraphQL } from './relay/fetch-graphql';

const platform = createWebPlatform();

export function App() {
  const session = useBffSession();

  return (
    <AppRoot
      title="Lorewyrm"
      session={session}
      fetchGraphQL={fetchGraphQL}
      createRouter={(routes) => createBrowserRouter(routes)}
      createPluginHost={createWorkerPluginHost}
      platform={platform}
    />
  );
}
