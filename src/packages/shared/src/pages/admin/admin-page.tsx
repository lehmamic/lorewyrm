import { useLingui } from '@lingui/react/macro';
import { BookLock, LibraryBig, RefreshCw, Users } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router';

import { Button, NavItem, NavList, SettingsLayout } from '@lorewyrm/design-system';

import { adminBooksPath, adminMigrationsPath, adminUsersPath, AppPath } from '../../routing/app-path';
import { Page } from '../page';

export function AdminPage() {
  const { t } = useLingui();

  return (
    <Page
      title={t`Administration`}
      description={t`The books on this server, who may use them, and the conversions to new versions of the rules.`}
      actions={
        <Button asChild iconStart={<LibraryBig aria-hidden />}>
          <Link to={AppPath.Compendium}>{t`Open the full compendium`}</Link>
        </Button>
      }
    >
      <SettingsLayout
        navigation={
          <NavList label={t`Administration sections`}>
            <NavItem asChild icon={<BookLock aria-hidden />}>
              <NavLink to={adminBooksPath}>{t`Books`}</NavLink>
            </NavItem>
            <NavItem asChild icon={<Users aria-hidden />}>
              <NavLink to={adminUsersPath}>{t`People`}</NavLink>
            </NavItem>
            <NavItem asChild icon={<RefreshCw aria-hidden />}>
              <NavLink to={adminMigrationsPath}>{t`Migrations`}</NavLink>
            </NavItem>
          </NavList>
        }
      >
        <Outlet />
      </SettingsLayout>
    </Page>
  );
}
