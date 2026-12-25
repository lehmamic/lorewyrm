import { useLingui } from '@lingui/react/macro';
import { FileText, Languages, Ruler, SunMoon } from 'lucide-react';
import { useMemo } from 'react';

import { PaperFormat, Theme } from '@lorewyrm/design-system';

import { type Locale, localeNames, locales } from '../../i18n/locale';
import { MeasurementSystem } from '../../measures/measurement-system';
import { useMeasurementSystemOptions } from '../../measures/use-measurement-system-options';
import { usePaperFormatOptions } from '../../preferences/use-paper-format-options';
import { useUserPreferences } from '../../preferences/user-preferences-context';
import { useThemeOptions } from '../../shell/use-theme-options';
import {
  type AppCommand,
  AppCommandEffect,
  AppCommandGroup,
  AppCommandSearchKind,
  AppCommandSection,
} from '../app-command';

export function useAppearanceCommands(): AppCommand[] {
  const { t } = useLingui();
  const { setTheme, setLocale, setMeasurementSystem, setPaperFormat } = useUserPreferences();
  const themeOptions = useThemeOptions();
  const measurementSystemOptions = useMeasurementSystemOptions();
  const paperFormatOptions = usePaperFormatOptions();

  return useMemo(
    (): AppCommand[] => [
      {
        id: 'appearance.theme',
        title: t`Switch theme`,
        section: AppCommandSection.Appearance,
        effect: AppCommandEffect.Change,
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
        effect: AppCommandEffect.Change,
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
      {
        id: 'appearance.units',
        title: t`Switch units`,
        section: AppCommandSection.Appearance,
        effect: AppCommandEffect.Change,
        icon: <Ruler aria-hidden />,
        parameters: {
          type: 'object',
          properties: { units: { type: 'string', title: t`Units`, enum: Object.values(MeasurementSystem) } },
          required: ['units'],
        },
        isAvailable: true,
        run: ({ units }) => setMeasurementSystem(units as MeasurementSystem),
        search: {
          kind: AppCommandSearchKind.List,
          group: AppCommandGroup.Commands,
          load: () =>
            Promise.resolve(
              measurementSystemOptions.map(({ value, label }) => ({
                key: value,
                title: t`Units: ${label}`,
                icon: <Ruler aria-hidden />,
                parameters: { units: value },
              })),
            ),
        },
      },
      {
        id: 'appearance.paper',
        title: t`Switch paper size`,
        section: AppCommandSection.Appearance,
        effect: AppCommandEffect.Change,
        icon: <FileText aria-hidden />,
        parameters: {
          type: 'object',
          properties: { paper: { type: 'string', title: t`Paper size`, enum: Object.values(PaperFormat) } },
          required: ['paper'],
        },
        isAvailable: true,
        run: ({ paper }) => setPaperFormat(paper as PaperFormat),
        search: {
          kind: AppCommandSearchKind.List,
          group: AppCommandGroup.Commands,
          load: () =>
            Promise.resolve(
              paperFormatOptions.map(({ value, label }) => ({
                key: value,
                title: t`Paper size: ${label}`,
                icon: <FileText aria-hidden />,
                parameters: { paper: value },
              })),
            ),
        },
      },
    ],
    [
      measurementSystemOptions,
      paperFormatOptions,
      setLocale,
      setMeasurementSystem,
      setPaperFormat,
      setTheme,
      t,
      themeOptions,
    ],
  );
}
