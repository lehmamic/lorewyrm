import { useLingui } from '@lingui/react/macro';
import { type ReactNode, useMemo } from 'react';
import { Link, Outlet, useMatches } from 'react-router';

import {
  AppShell,
  AppShellActions,
  AppShellBrand,
  AppShellHeader,
  AppShellMain,
  Logo,
  LogoSize,
  LogoVariant,
  useMediaQuery,
  viewport,
} from '@lorewyrm/design-system';

import { AppCommandsProvider } from '../app-commands';
import { CoreAppCommands } from '../app-commands/commands/core-app-commands';
import { UnsavedInputProvider } from '../app-steering/unsaved-input-context';
import { CommandBar } from '../command-bar/command-bar';
import { EncounterQueueProvider } from '../encounters/encounter-queue';
import { LinkIndexProvider } from '../links/link-index-provider';
import { NotificationBell } from '../notifications/notification-bell';
import { OfflineNotice } from '../refresh/offline-notice';
import { RefreshButton } from '../refresh/refresh-button';
import { RollResultsProvider } from '../roll-tables/roll-results';
import { AppPath } from '../routing/app-path';
import type { AppRouteHandle } from '../routing/context-kind';
import { useActiveContext } from '../routing/use-active-context';
import { SessionNotesProvider } from '../session-run/session-notes-provider';
import { coreSideTools } from '../side-tools/core-side-tools';
import type { SideTool } from '../side-tools/side-tool';
import { SideToolPanel } from '../side-tools/side-tool-panel';
import { SideToolRail } from '../side-tools/side-tool-rail';
import { SideToolsProvider } from '../side-tools/side-tools-provider';
import { ToolsButton } from '../side-tools/tools-button';
import { AreaNavigation } from './area-navigation';
import { ProfileMenu } from './profile-menu';
import { ShellContextBar } from './shell-context-bar';

export type AppShellLayoutProps = {
  extension?: ReactNode;
  actions?: ReactNode;
  sideTools?: readonly SideTool[];
};

const noTools: readonly SideTool[] = [];

export function AppShellLayout({ extension, actions, sideTools = noTools }: AppShellLayoutProps) {
  const { t } = useLingui();
  const matches = useMatches();
  const isPhone = useMediaQuery(viewport.phone);
  const { campaignId, worldId } = useActiveContext();
  const tools = useMemo(() => [...coreSideTools, ...sideTools], [sideTools]);
  const context = matches
    .map((match) => (match.handle as AppRouteHandle | undefined)?.context)
    .filter((kind) => kind !== undefined)
    .at(-1);

  return (
    <AppCommandsProvider>
      <UnsavedInputProvider>
        <LinkIndexProvider campaignId={campaignId} worldId={worldId}>
          <EncounterQueueProvider>
            <RollResultsProvider campaignId={campaignId}>
              <SessionNotesProvider>
                <SideToolsProvider tools={tools}>
                  <CoreAppCommands />
                  {extension}
                  <AppShell
                    header={
                      <AppShellHeader>
                        <AppShellBrand>
                          <Link to={AppPath.Dashboard} aria-label={t`Lorewyrm home`}>
                            <Logo size={LogoSize.Small} variant={isPhone ? LogoVariant.Mark : LogoVariant.Full} />
                          </Link>
                        </AppShellBrand>
                        <AreaNavigation />
                        <AppShellActions>
                          <CommandBar />
                          <ToolsButton />
                          <RefreshButton />
                          {actions}
                          <NotificationBell />
                          <ProfileMenu />
                        </AppShellActions>
                      </AppShellHeader>
                    }
                    contextBar={context && <ShellContextBar kind={context} />}
                    toolPanel={<SideToolPanel />}
                    toolRail={<SideToolRail />}
                  >
                    <AppShellMain>
                      <Outlet />
                    </AppShellMain>
                  </AppShell>
                  <OfflineNotice />
                </SideToolsProvider>
              </SessionNotesProvider>
            </RollResultsProvider>
          </EncounterQueueProvider>
        </LinkIndexProvider>
      </UnsavedInputProvider>
    </AppCommandsProvider>
  );
}
