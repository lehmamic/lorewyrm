import { createHashRouter } from 'react-router';

import { createWorkerPluginHost } from '@dm-tool/plugin-host-worker';
import { AppRoot, type ImageUrl } from '@dm-tool/shared';

import { useStudioSession } from './auth/use-studio-session';
import { StudioCommands } from './commands/studio-commands';
import { loadStudioMessages } from './locales/load-studio-messages';
import { createStudioPlatform } from './platform/create-studio-platform';
import { fetchGraphQL } from './relay/fetch-graphql';
import { agentSettingsExtension } from './settings/agent-settings-extension';

const settingsExtensions = [agentSettingsExtension];

const shellExtension = <StudioCommands />;

const imageUrl: ImageUrl = (imageId, campaignId) =>
  `lorewyrm-image://${encodeURIComponent(imageId)}${campaignId ? `?campaignId=${encodeURIComponent(campaignId)}` : ''}`;

const platform = createStudioPlatform(window.studio);

export function App() {
  const session = useStudioSession();

  return (
    <AppRoot
      title="Lorewyrm Studio"
      session={session}
      fetchGraphQL={fetchGraphQL}
      createRouter={(routes) => createHashRouter(routes)}
      settingsExtensions={settingsExtensions}
      shellExtension={shellExtension}
      loadMessages={loadStudioMessages}
      imageUrl={imageUrl}
      createPluginHost={(context) => createWorkerPluginHost({ resolveEntry: context.resolveEntry })}
      platform={platform}
    />
  );
}
