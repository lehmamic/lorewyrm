import { useLingui } from '@lingui/react/macro';
import { Languages, LogOut, Settings, ShieldUser } from 'lucide-react';
import { useNavigate } from 'react-router';

import {
  Avatar,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioIndicator,
  DropdownMenuRadioItem,
  DropdownMenuSegmentedControl,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  IconButton,
  type Theme,
} from '@dm-tool/design-system';

import { useIsAdministrator } from '../account/use-is-administrator';
import { type Locale, localeNames, locales } from '../i18n/locale';
import { useUserPreferences } from '../preferences/user-preferences-context';
import { AppPath } from '../routing/app-path';
import { useSession } from '../session/session-context';
import { ProfileEmail, ProfileIdentity, ProfileName } from './profile-menu.styled';
import { useThemeOptions } from './use-theme-options';

export function ProfileMenu() {
  const { t } = useLingui();
  const { user, signOut } = useSession();
  const { theme, setTheme, locale, setLocale } = useUserPreferences();
  const themeOptions = useThemeOptions();
  const navigate = useNavigate();
  const isAdministrator = useIsAdministrator();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label={t`Profile and settings`} icon={<Avatar name={user.displayName} alt="" />} tooltip={false} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>
          <ProfileIdentity>
            <ProfileName>{user.displayName}</ProfileName>
            {user.email && <ProfileEmail>{user.email}</ProfileEmail>}
          </ProfileIdentity>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem icon={<Settings aria-hidden />} onSelect={() => navigate(AppPath.Settings)}>
          {t`Settings`}
        </DropdownMenuItem>
        {isAdministrator && (
          <DropdownMenuItem icon={<ShieldUser aria-hidden />} onSelect={() => navigate(AppPath.Admin)}>
            {t`Administration`}
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>{t`Theme`}</DropdownMenuLabel>
        <DropdownMenuSegmentedControl
          aria-label={t`Theme`}
          value={theme}
          onValueChange={(value) => setTheme(value as Theme)}
          options={themeOptions}
        />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger icon={<Languages aria-hidden />}>
            {t`Language: ${localeNames[locale]}`}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuRadioGroup value={locale} onValueChange={(value) => setLocale(value as Locale)}>
              {locales.map((value) => (
                <DropdownMenuRadioItem
                  key={value}
                  value={value}
                  lang={value}
                  indicator={DropdownMenuRadioIndicator.Check}
                >
                  {localeNames[value]}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem icon={<LogOut aria-hidden />} onSelect={signOut}>
          {t`Sign out`}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
