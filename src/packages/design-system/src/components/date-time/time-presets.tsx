import type { LocalTime } from '@js-joda/core';

import { formatLocalTime } from './date-format';
import { PresetChip, PresetList } from './picker.styled';

type TimePresetsProps = {
  presets: LocalTime[];
  value: LocalTime | null;
  onSelect: (value: LocalTime) => void;
  locale?: string;
  label?: string;
};

export function TimePresets({ presets, value, onSelect, locale, label }: TimePresetsProps) {
  return (
    <PresetList role="group" aria-label={label}>
      {presets.map((preset) => (
        <PresetChip
          key={preset.toString()}
          type="button"
          aria-pressed={Boolean(value?.equals(preset))}
          onClick={() => onSelect(preset)}
        >
          {formatLocalTime(preset, locale)}
        </PresetChip>
      ))}
    </PresetList>
  );
}
