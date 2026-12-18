import { useLingui } from '@lingui/react/macro';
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

import { CommandBar } from '../command-bar/command-bar';
import { CompendiumPeekProvider } from '../compendium/compendium-peek-provider';
import { AppPath } from '../routing/app-path';
import type { AppRouteHandle } from '../routing/context-kind';
import { AreaNavigation } from './area-navigation';
import { ProfileMenu } from './profile-menu';
import { ShellContextBar } from './shell-context-bar';

export function AppShellLayout() {
  const { t } = useLingui();
  const matches = useMatches();
  const context = matches
    .map((match) => (match.handle as AppRouteHandle | undefined)?.context)
    .filter((kind) => kind !== undefined)
    .at(-1);

  const campaignId = matches.at(-1)?.params.campaignId ?? null;

  return (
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
            <CommandBar campaignId={campaignId} />
            <ProfileMenu />
          </AppShellActions>
        </AppShellHeader>
      }
      contextBar={context && <ShellContextBar kind={context} />}
    >
      <AppShellMain>
        <CompendiumPeekProvider campaignId={campaignId}>
          <Outlet />
        </CompendiumPeekProvider>
      </AppShellMain>
    </AppShell>
  );
}
