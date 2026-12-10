import { type ReactNode, useState } from 'react';

import { ControlSize } from '../core/control-size';
import { useFieldLabelId } from './field-context';
import { SegmentedItem, SegmentedRoot } from './segmented-control.styled';

export type SegmentedControlOption = {
  value: string;
  label: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
  'aria-label'?: string;
};

export type SegmentedControlProps = {
  options: SegmentedControlOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  size?: ControlSize;
  fullWidth?: boolean;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
};

export function SegmentedControl({
  options,
  value,
  defaultValue,
  onValueChange,
  size = ControlSize.Medium,
  fullWidth,
  ...props
}: SegmentedControlProps) {
  const [inner, setInner] = useState(defaultValue ?? '');
  const current = value ?? inner;
  const labelId = useFieldLabelId();

  return (
    <SegmentedRoot
      type="single"
      $fullWidth={fullWidth}
      value={current}
      onValueChange={(next: string) => {
        if (next) {
          setInner(next);
          onValueChange?.(next);
        }
      }}
      aria-labelledby={props['aria-label'] ? undefined : labelId}
      {...props}
    >
      {options.map((option) => (
        <SegmentedItem
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          aria-label={option['aria-label']}
          $size={size}
        >
          {option.icon}
          {option.label}
        </SegmentedItem>
      ))}
    </SegmentedRoot>
  );
}
