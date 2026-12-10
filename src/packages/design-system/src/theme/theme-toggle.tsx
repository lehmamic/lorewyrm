import { Moon, Sun } from 'lucide-react';

import { IconButton } from '../components/core/icon-button';
import { Theme } from './theme';
import { useTheme } from './theme-provider';

type ThemeToggleProps = {
  darkLabel: string;
  lightLabel: string;
};

export function ThemeToggle({ darkLabel, lightLabel }: ThemeToggleProps) {
  const { resolvedTheme, setTheme } = useTheme();

  const isDark = resolvedTheme === Theme.Dark;

  return (
    <IconButton
      label={isDark ? lightLabel : darkLabel}
      icon={isDark ? <Sun aria-hidden /> : <Moon aria-hidden />}
      onClick={() => setTheme(isDark ? Theme.Light : Theme.Dark)}
    />
  );
}
