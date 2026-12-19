import { createHashRouter } from 'react-router';

import { createWorkerPluginHost } from '@dm-tool/plugin-host-worker';
import { AppRoot, type ImageUrl } from '@dm-tool/shared';

import { AgentPanel } from './agent/agent-panel';
import { AgentStore } from './agent/agent-store';
import { AgentStoreContext } from './agent/agent-store-context';
import { AgentToggle } from './agent/agent-toggle';
import { AppControl } from './app-control/app-control';
import { useStudioSession } from './auth/use-studio-session';
import { StudioCommands } from './commands/studio-commands';
import { loadStudioMessages } from './locales/load-studio-messages';
import { createStudioPlatform } from './platform/create-studio-platform';
import { fetchGraphQL } from './relay/fetch-graphql';
import { agentSettingsExtension } from './settings/agent-settings-extension';

const settingsExtensions = [agentSettingsExtension];

const shellExtension = (
  <>
    <StudioCommands />
    <AppControl api={window.studio.appControl} />
  </>
);
const shellActions = <AgentToggle />;
const shellAside = <AgentPanel />;

const imageUrl: ImageUrl = (imageId, campaignId) =>
  `lorewyrm-image://${encodeURIComponent(imageId)}${campaignId ? `?campaignId=${encodeURIComponent(campaignId)}` : ''}`;

const platform = createStudioPlatform(window.studio);
const agentStore = new AgentStore(window.studio.agents, platform.storage);

export function App() {
  const session = useStudioSession();

  return (
    <AgentStoreContext value={agentStore}>
      <AppRoot
        title="Lorewyrm Studio"
        session={session}
        fetchGraphQL={fetchGraphQL}
        createRouter={(routes) => createHashRouter(routes)}
        settingsExtensions={settingsExtensions}
        shellExtension={shellExtension}
        shellActions={shellActions}
        shellAside={shellAside}
        loadMessages={loadStudioMessages}
        imageUrl={imageUrl}
        createPluginHost={createWorkerPluginHost}
        platform={platform}
      />
    </AgentStoreContext>
  );
}
