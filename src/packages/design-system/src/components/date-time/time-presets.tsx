import { formatIsoTime, type IsoTime } from './date-utils';
import { PresetChip, PresetList } from './picker.styled';

type TimePresetsProps = {
  presets: IsoTime[];
  value: IsoTime | '';
  onSelect: (value: IsoTime) => void;
  locale?: string;
  label?: string;
};

export function TimePresets({ presets, value, onSelect, locale, label }: TimePresetsProps) {
  return (
    <PresetList role="group" aria-label={label}>
      {presets.map((preset) => (
        <PresetChip key={preset} type="button" aria-pressed={preset === value} onClick={() => onSelect(preset)}>
          {formatIsoTime(preset, locale)}
        </PresetChip>
      ))}
    </PresetList>
  );
}
