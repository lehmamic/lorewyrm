import { Check } from 'lucide-react';
import { RadioGroup } from 'radix-ui';

import type { CoverColor } from '../data-display/cover-color';
import { Tooltip } from '../overlays/tooltip';
import { Swatch, SwatchGroup } from './color-swatch-picker.styled';
import { useFieldLabelId } from './field-context';

export type ColorSwatchOption = {
  value: CoverColor;
  label: string;
};

export type ColorSwatchPickerProps = {
  value: CoverColor;
  options: ColorSwatchOption[];
  onValueChange: (value: CoverColor) => void;
  'aria-label'?: string;
  disabled?: boolean;
};

export function ColorSwatchPicker({ value, options, onValueChange, disabled, ...props }: ColorSwatchPickerProps) {
  const labelId = useFieldLabelId();

  return (
    <SwatchGroup
      value={value}
      onValueChange={(next) => onValueChange(next as CoverColor)}
      orientation="horizontal"
      aria-label={props['aria-label']}
      aria-labelledby={props['aria-label'] ? undefined : labelId}
      disabled={disabled}
    >
      {options.map((option) => (
        <Tooltip key={option.value} content={option.label}>
          <Swatch value={option.value} $color={option.value} aria-label={option.label}>
            <RadioGroup.Indicator asChild>
              <Check aria-hidden />
            </RadioGroup.Indicator>
          </Swatch>
        </Tooltip>
      ))}
    </SwatchGroup>
  );
}
