import { useLingui } from '@lingui/react/macro';
import { Monitor, Moon, Sun } from 'lucide-react';
import { type ReactNode, useMemo } from 'react';

import { Theme } from '@lorewyrm/design-system';

export type ThemeOption = {
  value: Theme;
  label: string;
  icon: ReactNode;
};

export function useThemeOptions(): ThemeOption[] {
  const { t } = useLingui();

  return useMemo(
    () => [
      { value: Theme.Dark, label: t`Dark`, icon: <Moon aria-hidden /> },
      { value: Theme.Light, label: t`Light`, icon: <Sun aria-hidden /> },
      { value: Theme.System, label: t`System`, icon: <Monitor aria-hidden /> },
    ],
    [t],
  );
}
