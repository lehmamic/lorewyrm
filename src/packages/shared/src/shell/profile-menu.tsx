import { useLingui } from '@lingui/react/macro';
import { LogOut, Settings } from 'lucide-react';
import { useNavigate } from 'react-router';

import {
  Avatar,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  IconButton,
  Theme,
  useTheme,
} from '@dm-tool/design-system';

import { AppPath } from '../routing/app-path';
import { useSession } from '../session/session-context';
import { ProfileEmail, ProfileIdentity, ProfileName } from './profile-menu.styled';
import { useThemeOptions } from './use-theme-options';

export function ProfileMenu() {
  const { t } = useLingui();
  const { user, signOut } = useSession();
  const { theme, setTheme } = useTheme();
  const themeOptions = useThemeOptions();
  const navigate = useNavigate();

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
        <DropdownMenuSeparator />
        <DropdownMenuLabel>{t`Theme`}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme} onValueChange={(value) => setTheme(value as Theme)}>
          {themeOptions.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem icon={<LogOut aria-hidden />} onSelect={signOut}>
          {t`Sign out`}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
