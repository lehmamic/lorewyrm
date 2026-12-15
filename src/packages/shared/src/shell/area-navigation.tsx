import { useLingui } from '@lingui/react/macro';
import { Globe, LayoutDashboard, Swords } from 'lucide-react';
import { NavLink } from 'react-router';

import { AppShellNav, AppShellNavItem } from '@dm-tool/design-system';

import { AppPath } from '../routing/app-path';

export function AreaNavigation() {
  const { t } = useLingui();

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
      <AppShellNavItem asChild icon={<Globe aria-hidden />}>
        <NavLink to={AppPath.Worlds}>{t`Worldbuilding`}</NavLink>
      </AppShellNavItem>
    </AppShellNav>
  );
}
