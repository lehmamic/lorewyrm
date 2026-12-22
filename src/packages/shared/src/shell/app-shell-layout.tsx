import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';
import { Link, Outlet, useMatches } from 'react-router';

import {
  AppShell,
  AppShellActions,
  AppShellBrand,
  AppShellHeader,
  AppShellMain,
  Logo,
  LogoSize,
} from '@dm-tool/design-system';

import { AppCommandsProvider } from '../app-commands';
import { CoreAppCommands } from '../app-commands/commands/core-app-commands';
import { UnsavedInputProvider } from '../app-steering/unsaved-input-context';
import { CommandBar } from '../command-bar/command-bar';
import { EntryPeekProvider } from '../links/entry-peek-provider';
import { LinkIndexProvider } from '../links/link-index-provider';
import { NotificationBell } from '../notifications/notification-bell';
import { OfflineNotice } from '../refresh/offline-notice';
import { RefreshButton } from '../refresh/refresh-button';
import { AppPath } from '../routing/app-path';
import type { AppRouteHandle } from '../routing/context-kind';
import { useActiveContext } from '../routing/use-active-context';
import { AreaNavigation } from './area-navigation';
import { ProfileMenu } from './profile-menu';
import { ShellContextBar } from './shell-context-bar';

export type AppShellLayoutProps = {
  extension?: ReactNode;
  actions?: ReactNode;
  aside?: ReactNode;
};

export function AppShellLayout({ extension, actions, aside }: AppShellLayoutProps) {
  const { t } = useLingui();
  const matches = useMatches();
  const { campaignId, worldId } = useActiveContext();
  const context = matches
    .map((match) => (match.handle as AppRouteHandle | undefined)?.context)
    .filter((kind) => kind !== undefined)
    .at(-1);

  return (
    <AppCommandsProvider>
      <UnsavedInputProvider>
        <LinkIndexProvider campaignId={campaignId} worldId={worldId}>
          <EntryPeekProvider campaignId={campaignId}>
            <CoreAppCommands />
            {extension}
            <AppShell
              header={
                <AppShellHeader>
                  <AppShellBrand>
                    <Link to={AppPath.Dashboard} aria-label={t`Lorewyrm home`}>
                      <Logo size={LogoSize.Small} />
                    </Link>
                  </AppShellBrand>
                  <AreaNavigation />
                  <AppShellActions>
                    <CommandBar />
                    <RefreshButton />
                    {actions}
                    <NotificationBell />
                    <ProfileMenu />
                  </AppShellActions>
                </AppShellHeader>
              }
              contextBar={context && <ShellContextBar kind={context} />}
              aside={aside}
            >
              <AppShellMain>
                <Outlet />
              </AppShellMain>
            </AppShell>
            <OfflineNotice />
          </EntryPeekProvider>
        </LinkIndexProvider>
      </UnsavedInputProvider>
    </AppCommandsProvider>
  );
}
