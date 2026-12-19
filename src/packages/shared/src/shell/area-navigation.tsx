import { useLingui } from '@lingui/react/macro';
import { Globe, LayoutDashboard, ShieldUser, Swords, UserRound } from 'lucide-react';
import { NavLink } from 'react-router';

import { AppShellNav, AppShellNavItem } from '@dm-tool/design-system';

import { useIsAdministrator } from '../account/use-is-administrator';
import { AppPath } from '../routing/app-path';

export function AreaNavigation() {
  const { t } = useLingui();
  const isAdministrator = useIsAdministrator();

  return (
    <AppShellNav label={t`Areas`}>
      <AppShellNavItem asChild icon={<LayoutDashboard aria-hidden />}>
        <NavLink to={AppPath.Dashboard} end>
          {t`Dashboard`}
        </NavLink>
      </AppShellNavItem>
      <AppShellNavItem asChild icon={<Swords aria-hidden />}>
        <NavLink to={AppPath.Campaigns}>{t`Campaigns`}</NavLink>
      </AppShellNavItem>
      <AppShellNavItem asChild icon={<UserRound aria-hidden />}>
        <NavLink to={AppPath.Characters}>{t`My characters`}</NavLink>
      </AppShellNavItem>
      <AppShellNavItem asChild icon={<Globe aria-hidden />}>
        <NavLink to={AppPath.Worlds}>{t`Worldbuilding`}</NavLink>
      </AppShellNavItem>
      {isAdministrator && (
        <AppShellNavItem asChild icon={<ShieldUser aria-hidden />}>
          <NavLink to={AppPath.Admin}>{t`Administration`}</NavLink>
        </AppShellNavItem>
      )}
    </AppShellNav>
  );
}
