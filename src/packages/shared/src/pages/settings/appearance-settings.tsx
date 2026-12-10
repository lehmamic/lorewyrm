import { SegmentedControl, SettingRow, SettingsSection, Theme, useTheme } from '@dm-tool/design-system';
import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';
import { useLocale } from '../../i18n/locale-provider';
import { Locale } from '../../i18n/locale';
import { useThemeOptions } from '../../shell/use-theme-options';

export function AppearanceSettings() {
  const { t } = useLingui();
  const { theme, setTheme } = useTheme();
  const { locale, setLocale } = useLocale();
  const themeOptions = useThemeOptions();
  const themeLabelId = useId();
  const languageLabelId = useId();

  return (
    <SettingsSection title={t`Appearance`} description={t`Stored on this device.`}>
      <SettingRow label={t`Theme`} labelId={themeLabelId}>
        <SegmentedControl
          aria-labelledby={themeLabelId}
          value={theme}
          onValueChange={(value) => setTheme(value as Theme)}
          options={themeOptions.map((option) => ({ value: option.value, label: option.label, icon: option.icon }))}
        />
      </SettingRow>
      <SettingRow
        label={t`Language`}
        hint={t`Missing translations fall back to English.`}
        labelId={languageLabelId}
      >
        <SegmentedControl
          aria-labelledby={languageLabelId}
          value={locale}
          onValueChange={(value) => setLocale(value as Locale)}
          options={[
            { value: Locale.German, label: 'Deutsch' },
            { value: Locale.English, label: 'English' },
          ]}
        />
      </SettingRow>
    </SettingsSection>
  );
}
