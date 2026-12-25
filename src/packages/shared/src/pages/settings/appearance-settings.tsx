import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import {
  type PaperFormat,
  SegmentedControl,
  Select,
  SettingRow,
  SettingsSection,
  type Theme,
} from '@lorewyrm/design-system';

import { type Locale, localeNames, locales } from '../../i18n/locale';
import type { MeasurementSystem } from '../../measures/measurement-system';
import { useMeasurementSystemOptions } from '../../measures/use-measurement-system-options';
import { useMeasures } from '../../measures/use-measures';
import { usePreferredPaperFormat } from '../../preferences/paper-format';
import { usePaperFormatOptions } from '../../preferences/use-paper-format-options';
import { useUserPreferences } from '../../preferences/user-preferences-context';
import { useThemeOptions } from '../../shell/use-theme-options';

export function AppearanceSettings() {
  const { t } = useLingui();
  const { theme, setTheme, locale, setLocale, setMeasurementSystem, setPaperFormat } = useUserPreferences();
  const paperFormat = usePreferredPaperFormat();
  const paperFormatOptions = usePaperFormatOptions();
  const themeOptions = useThemeOptions();
  const { system } = useMeasures();
  const measurementSystemOptions = useMeasurementSystemOptions();
  const themeLabelId = useId();
  const languageLabelId = useId();
  const unitsLabelId = useId();
  const paperLabelId = useId();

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
      <SettingRow
        label={t`Units`}
        hint={t`Lengths and weights in rule texts are converted for display.`}
        labelId={unitsLabelId}
      >
        <SegmentedControl
          aria-labelledby={unitsLabelId}
          value={system}
          onValueChange={(value) => setMeasurementSystem(value as MeasurementSystem)}
          options={measurementSystemOptions}
        />
      </SettingRow>
      <SettingRow
        label={t`Paper size`}
        hint={t`Everything you print is laid out for this paper.`}
        labelId={paperLabelId}
      >
        <SegmentedControl
          aria-labelledby={paperLabelId}
          value={paperFormat}
          onValueChange={(value) => setPaperFormat(value as PaperFormat)}
          options={paperFormatOptions}
        />
      </SettingRow>
    </SettingsSection>
  );
}
