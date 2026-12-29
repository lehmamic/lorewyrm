import { useLingui } from '@lingui/react/macro';
import { Blocks, BookLock, BrushCleaning, LibraryBig, RefreshCw, Users } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router';

import { Button, NavItem, NavList, NavSection, SettingsLayout } from '@lorewyrm/design-system';

import {
  adminBooksPath,
  adminCleanupPath,
  adminExtensionsPath,
  adminMigrationsPath,
  adminUsersPath,
  AppPath,
} from '../../routing/app-path';
import { Page } from '../page';

export function AdminPage() {
  const { t } = useLingui();

  return (
    <Page
      title={t`Administration`}
      description={t`The books and extensions on this server, who may use the books, the conversions to new versions of the rules, and removed content that is still used.`}
      actions={
        <Button asChild iconStart={<LibraryBig aria-hidden />}>
          <Link to={AppPath.Compendium}>{t`Open the full compendium`}</Link>
        </Button>
      }
    >
      <SettingsLayout
        navigation={
          <NavList label={t`Administration sections`}>
            <NavSection label={t`Compendium`}>
              <NavItem asChild icon={<BookLock aria-hidden />}>
                <NavLink to={adminBooksPath}>{t`Books`}</NavLink>
              </NavItem>
              <NavItem asChild icon={<Blocks aria-hidden />}>
                <NavLink to={adminExtensionsPath}>{t`Extensions`}</NavLink>
              </NavItem>
              <NavItem asChild icon={<BrushCleaning aria-hidden />}>
                <NavLink to={adminCleanupPath}>{t`Clean up`}</NavLink>
              </NavItem>
            </NavSection>
            <NavSection label={t`Server`}>
              <NavItem asChild icon={<Users aria-hidden />}>
                <NavLink to={adminUsersPath}>{t`People`}</NavLink>
              </NavItem>
              <NavItem asChild icon={<RefreshCw aria-hidden />}>
                <NavLink to={adminMigrationsPath}>{t`Migrations`}</NavLink>
              </NavItem>
            </NavSection>
          </NavList>
        }
      >
        <Outlet />
      </SettingsLayout>
    </Page>
  );
}
