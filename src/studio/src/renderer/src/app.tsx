import { createHashRouter } from 'react-router';

import { createWorkerPluginHost } from '@lorewyrm/plugin-host-worker';
import { AppRoot, type ImageUrl } from '@lorewyrm/shared';

import { AgentPanel } from './agent/agent-panel';
import { AgentStore } from './agent/agent-store';
import { AgentStoreContext } from './agent/agent-store-context';
import { AgentToggle } from './agent/agent-toggle';
import { AppControl } from './app-control/app-control';
import { useStudioSession } from './auth/use-studio-session';
import { CopyLinkButton } from './commands/copy-link-button';
import { StudioCommands } from './commands/studio-commands';
import { StudioImageGenerator } from './images/studio-image-generator';
import { loadStudioMessages } from './locales/load-studio-messages';
import { createStudioPlatform } from './platform/create-studio-platform';
import { fetchGraphQL } from './relay/fetch-graphql';
import { agentSettingsExtension } from './settings/agent-settings-extension';
import { UpdateCommands } from './updates/update-commands';
import { UpdateNotice } from './updates/update-notice';
import { updateSettingsExtension } from './updates/update-settings-extension';
import { UpdateStore } from './updates/update-store';
import { UpdateStoreContext } from './updates/update-store-context';

const settingsExtensions = [agentSettingsExtension, updateSettingsExtension];

const shellExtension = (
  <>
    <StudioCommands />
    <UpdateCommands />
    <AppControl api={window.studio.appControl} />
  </>
);
const shellActions = (
  <>
    <UpdateNotice />
    <CopyLinkButton />
    <AgentToggle />
  </>
);
const shellAside = <AgentPanel />;

const imageUrl: ImageUrl = (imageId, campaignId) =>
  `lorewyrm-image://${encodeURIComponent(imageId)}${campaignId ? `?campaignId=${encodeURIComponent(campaignId)}` : ''}`;

const platform = createStudioPlatform(window.studio);
const agentStore = new AgentStore(window.studio.agents, platform.storage);
const updateStore = new UpdateStore(window.studio.updates);

export function App() {
  const session = useStudioSession();

  return (
    <AgentStoreContext value={agentStore}>
      <UpdateStoreContext value={updateStore}>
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
          imageGenerator={StudioImageGenerator}
          createPluginHost={createWorkerPluginHost}
          platform={platform}
        />
      </UpdateStoreContext>
    </AgentStoreContext>
  );
}
