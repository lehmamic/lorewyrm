import { createHashRouter } from 'react-router';

import { AppRoot } from '@dm-tool/shared';

import { useStudioSession } from './auth/use-studio-session';
import { loadStudioMessages } from './locales/load-studio-messages';
import { fetchGraphQL } from './relay/fetch-graphql';
import { agentSettingsExtension } from './settings/agent-settings-extension';

const settingsExtensions = [agentSettingsExtension];

export function App() {
  const session = useStudioSession();

  return (
    <AppRoot
      title="Lorewyrm Studio"
      session={session}
      fetchGraphQL={fetchGraphQL}
      createRouter={(routes) => createHashRouter(routes)}
      settingsExtensions={settingsExtensions}
      loadMessages={loadStudioMessages}
    />
  );
}
