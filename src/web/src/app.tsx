import { useState } from 'react';
import { createBrowserRouter } from 'react-router';

import { createWorkerPluginHost } from '@lorewyrm/plugin-host-worker';
import { AppRoot } from '@lorewyrm/shared';

import { useBffSession } from './auth/use-bff-session';
import { InstalledAppCommands } from './installed-app/app-commands';
import { appSettingsExtension } from './installed-app/app-settings-extension';
import { AppInstallationContext, AppUpdatesContext } from './installed-app/app-stores-context';
import { UpdateNotice } from './installed-app/update-notice';
import { webCatalogs } from './locales/web-catalogs';
import { createWebPlatform } from './platform/create-web-platform';
import { fetchGraphQL } from './relay/fetch-graphql';
import type { AppInstallation } from './service-worker/app-installation';
import type { AppUpdates } from './service-worker/app-updates';

const settingsExtensions = [appSettingsExtension];
const shellExtension = <InstalledAppCommands />;
const shellActions = <UpdateNotice />;

export type AppProps = { updates: AppUpdates; installation: AppInstallation };

export function App({ updates, installation }: AppProps) {
  const [platform] = useState(() => createWebPlatform(window, () => void updates.reloadToNewest()));
  const session = useBffSession(platform.storage);

  return (
    <AppUpdatesContext value={updates}>
      <AppInstallationContext value={installation}>
        <AppRoot
          title="Lorewyrm"
          session={session}
          fetchGraphQL={fetchGraphQL}
          createRouter={(routes) => createBrowserRouter(routes)}
          settingsExtensions={settingsExtensions}
          shellExtension={shellExtension}
          shellActions={shellActions}
          appCatalogs={webCatalogs}
          createPluginHost={createWorkerPluginHost}
          platform={platform}
        />
      </AppInstallationContext>
    </AppUpdatesContext>
  );
}
