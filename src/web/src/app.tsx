import { AppRoot } from '@dm-tool/shared';
import { createBrowserRouter } from 'react-router';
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
    />
  );
}
