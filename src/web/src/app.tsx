import { createBrowserRouter } from 'react-router';

import { createWorkerPluginHost } from '@dm-tool/plugin-host-worker';
import { AppRoot } from '@dm-tool/shared';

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
      createPluginHost={(context) => createWorkerPluginHost({ resolveEntry: context.resolveEntry })}
      platform={platform}
    />
  );
}
