import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import { SegmentedControl, Select, SettingRow, SettingsSection, type Theme } from '@lorewyrm/design-system';

import { type Locale, localeNames, locales } from '../../i18n/locale';
import { useUserPreferences } from '../../preferences/user-preferences-context';
import { useThemeOptions } from '../../shell/use-theme-options';

export function AppearanceSettings() {
  const { t } = useLingui();
  const { theme, setTheme, locale, setLocale } = useUserPreferences();
  const themeOptions = useThemeOptions();
  const themeLabelId = useId();
  const languageLabelId = useId();

  return (
    <SettingsSection title={t`Appearance`} description={t`Saved with your account, for the web app and the Studio.`}>
      <SettingRow label={t`Theme`} labelId={themeLabelId}>
        <SegmentedControl
          aria-labelledby={themeLabelId}
          value={theme}
          onValueChange={(value) => setTheme(value as Theme)}
          options={themeOptions.map((option) => ({ value: option.value, label: option.label, icon: option.icon }))}
        />
      </SettingRow>
      <SettingRow label={t`Language`} hint={t`Missing translations fall back to English.`} labelId={languageLabelId}>
        <Select
          aria-labelledby={languageLabelId}
          value={locale}
          onValueChange={(value) => setLocale(value as Locale)}
          options={locales.map((value) => ({ value, label: <span lang={value}>{localeNames[value]}</span> }))}
        />
      </SettingRow>
    </SettingsSection>
  );
}
