import { createHashRouter } from 'react-router';

import { createWorkerPluginHost } from '@lorewyrm/plugin-host-worker';
import { AppRoot, type ImageUrl } from '@lorewyrm/shared';

import { agentSideTool } from './agent/agent-side-tool';
import { AgentStore } from './agent/agent-store';
import { AgentStoreContext } from './agent/agent-store-context';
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
  </>
);
const sideTools = [agentSideTool];

const imageUrl: ImageUrl = (imageId, campaignId) =>
  `lorewyrm-image://${encodeURIComponent(imageId)}${campaignId ? `?campaignId=${encodeURIComponent(campaignId)}` : ''}`;

const platform = createStudioPlatform(window.studio);
const agentStore = new AgentStore(window.studio.agents);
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
          sideTools={sideTools}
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
