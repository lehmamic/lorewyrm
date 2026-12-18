import { useLingui } from '@lingui/react/macro';
import { Bell, BookLock, CircleUserRound, Palette, ShieldCheck } from 'lucide-react';
import { type ReactNode } from 'react';
import { Navigate, NavLink, useParams } from 'react-router';

import { NavItem, NavList, SettingsLayout } from '@dm-tool/design-system';

import { AdministratorOnly } from '../../account/administrator-only';
import { QueryBoundary } from '../../relay/query-boundary';
import { settingsPath } from '../../routing/app-path';
import { Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import { AccountSettings } from './account-settings';
import { AppearanceSettings } from './appearance-settings';
import { BookSettings } from './book-settings';
import { NotificationSettings } from './notification-settings';
import { ProfileSettings } from './profile-settings';
import type { SettingsExtension } from './settings-extension';
import { SettingsSectionId } from './settings-section-id';

type SettingsEntry = {
  id: string;
  label: ReactNode;
  icon?: ReactNode;
  element: ReactNode;
  isForAdministrators?: boolean;
};

function SettingsNavItem({ entry }: { entry: SettingsEntry }) {
  const item = (
    <NavItem asChild icon={entry.icon}>
      <NavLink to={settingsPath(entry.id)}>{entry.label}</NavLink>
    </NavItem>
  );

  return entry.isForAdministrators ? (
    <QueryBoundary fallback={null} errorFallback={null}>
      <AdministratorOnly>{item}</AdministratorOnly>
    </QueryBoundary>
  ) : (
    item
  );
}

export function SettingsPage({ extensions = [] }: { extensions?: SettingsExtension[] }) {
  const { t } = useLingui();
  const { section } = useParams();

  const entries: SettingsEntry[] = [
    {
      id: SettingsSectionId.Profile,
      label: t`Profile`,
      icon: <CircleUserRound aria-hidden />,
      element: <ProfileSettings />,
    },
    {
      id: SettingsSectionId.Appearance,
      label: t`Appearance`,
      icon: <Palette aria-hidden />,
      element: <AppearanceSettings />,
    },
    ...extensions,
    {
      id: SettingsSectionId.Notifications,
      label: t`Notifications`,
      icon: <Bell aria-hidden />,
      element: <NotificationSettings />,
    },
    {
      id: SettingsSectionId.Books,
      label: t`Books`,
      icon: <BookLock aria-hidden />,
      element: <BookSettings />,
      isForAdministrators: true,
    },
    {
      id: SettingsSectionId.Account,
      label: t`Account`,
      icon: <ShieldCheck aria-hidden />,
      element: <AccountSettings />,
    },
  ];

  const active = entries.find((entry) => entry.id === section);

  const toProfile = <Navigate to={settingsPath(SettingsSectionId.Profile)} replace />;

  if (!active) {
    return toProfile;
  }

  return (
    <Page title={t`Settings`}>
      <SettingsLayout
        navigation={
          <NavList label={t`Settings sections`}>
            {entries.map((entry) => (
              <SettingsNavItem key={entry.id} entry={entry} />
            ))}
          </NavList>
        }
      >
        {active.isForAdministrators ? (
          <PageQueryBoundary key={active.id}>
            <AdministratorOnly otherwise={toProfile}>{active.element}</AdministratorOnly>
          </PageQueryBoundary>
        ) : (
          active.element
        )}
      </SettingsLayout>
    </Page>
  );
}
