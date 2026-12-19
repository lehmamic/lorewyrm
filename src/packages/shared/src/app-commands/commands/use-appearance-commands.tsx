import { useLingui } from '@lingui/react/macro';
import { Languages, SunMoon } from 'lucide-react';
import { useMemo } from 'react';

import { Theme, useTheme } from '@dm-tool/design-system';

import { Locale, locales } from '../../i18n/locale';
import { useLocale } from '../../i18n/locale-provider';
import { useThemeOptions } from '../../shell/use-theme-options';
import {
  type AppCommand,
  AppCommandEffect,
  AppCommandGroup,
  AppCommandSearchKind,
  AppCommandSection,
} from '../app-command';

const localeNames: Record<Locale, string> = { en: 'English', de: 'Deutsch' };

export function useAppearanceCommands(): AppCommand[] {
  const { t } = useLingui();
  const { setTheme } = useTheme();
  const { setLocale } = useLocale();
  const themeOptions = useThemeOptions();

  return useMemo(
    (): AppCommand[] => [
      {
        id: 'appearance.theme',
        title: t`Switch theme`,
        section: AppCommandSection.Appearance,
        effect: AppCommandEffect.Show,
        icon: <SunMoon aria-hidden />,
        parameters: {
          type: 'object',
          properties: { theme: { type: 'string', title: t`Theme`, enum: Object.values(Theme) } },
          required: ['theme'],
        },
        isAvailable: true,
        run: ({ theme }) => setTheme(theme as Theme),
        search: {
          kind: AppCommandSearchKind.List,
          group: AppCommandGroup.Commands,
          load: () =>
            Promise.resolve(
              themeOptions.map(({ value, label, icon }) => ({
                key: value,
                title: t`Theme: ${label}`,
                icon,
                parameters: { theme: value },
              })),
            ),
        },
      },
      {
        id: 'appearance.language',
        title: t`Switch language`,
        section: AppCommandSection.Appearance,
        effect: AppCommandEffect.Show,
        icon: <Languages aria-hidden />,
        parameters: {
          type: 'object',
          properties: { locale: { type: 'string', title: t`Language`, enum: locales } },
          required: ['locale'],
        },
        isAvailable: true,
        run: ({ locale }) => setLocale(locale as Locale),
        search: {
          kind: AppCommandSearchKind.List,
          group: AppCommandGroup.Commands,
          load: () =>
            Promise.resolve(
              locales.map((locale) => ({
                key: locale,
                title: t`Language: ${localeNames[locale]}`,
                icon: <Languages aria-hidden />,
                parameters: { locale },
              })),
            ),
        },
      },
    ],
    [setLocale, setTheme, t, themeOptions],
  );
}
