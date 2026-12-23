import { useLingui } from '@lingui/react/macro';
import { Bell, CircleUserRound, Palette, ShieldCheck } from 'lucide-react';
import { type ReactNode } from 'react';
import { Navigate, NavLink, useParams } from 'react-router';

import { ContentWidth, NavItem, NavList, SettingsLayout } from '@lorewyrm/design-system';

import { settingsPath } from '../../routing/app-path';
import { Page } from '../page';
import { AccountSettings } from './account-settings';
import { AppearanceSettings } from './appearance-settings';
import { NotificationSettings } from './notification-settings';
import { ProfileSettings } from './profile-settings';
import type { SettingsExtension } from './settings-extension';
import { SettingsSectionId } from './settings-section-id';

type SettingsEntry = {
  id: string;
  label: ReactNode;
  icon?: ReactNode;
  element: ReactNode;
};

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
      id: SettingsSectionId.Account,
      label: t`Account`,
      icon: <ShieldCheck aria-hidden />,
      element: <AccountSettings />,
    },
  ];

  const active = entries.find((entry) => entry.id === section);

  if (!active) {
    return <Navigate to={settingsPath(SettingsSectionId.Profile)} replace />;
  }

  return (
    <Page width={ContentWidth.Form} title={t`Settings`}>
      <SettingsLayout
        navigation={
          <NavList label={t`Settings sections`}>
            {entries.map((entry) => (
              <NavItem key={entry.id} asChild icon={entry.icon}>
                <NavLink to={settingsPath(entry.id)}>{entry.label}</NavLink>
              </NavItem>
            ))}
          </NavList>
        }
      >
        {active.element}
      </SettingsLayout>
    </Page>
  );
}
