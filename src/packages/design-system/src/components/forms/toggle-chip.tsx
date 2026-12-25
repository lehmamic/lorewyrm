import { Toggle, ToggleGroup } from 'radix-ui';
import { type ComponentProps, type ReactNode, useState } from 'react';

import { toneColor, toneSoft } from '../../styles/tone';
import { Tone } from '../core/tone';
import { useFieldLabelId } from './field-context';
import { ChipButton, SingleChipGroupRoot, ToggleChipGroupRoot } from './toggle-chip.styled';

function toneProps(tone: Tone) {
  const color = tone === Tone.Neutral ? 'var(--accent)' : toneColor(tone);

  return {
    $color: color,
    $soft: tone === Tone.Neutral ? 'var(--accent-soft)' : toneSoft(tone, 16),
    $border: `color-mix(in srgb, ${color} 55%, transparent)`,
  };
}

export type ToggleChipProps = Omit<ComponentProps<typeof Toggle.Root>, 'asChild'> & {
  tone?: Tone;
  icon?: ReactNode;
};

export function ToggleChip({ tone = Tone.Neutral, icon, children, ...props }: ToggleChipProps) {
  return (
    <Toggle.Root asChild {...props}>
      <ChipButton type="button" {...toneProps(tone)}>
        {icon}
        {children}
      </ChipButton>
    </Toggle.Root>
  );
}

type ToggleChipGroupBaseProps = {
  disabled?: boolean;
  className?: string;
  children: ReactNode;
  'aria-label'?: string;
  'aria-labelledby'?: string;
};

type MultipleChipGroupProps = ToggleChipGroupBaseProps & {
  type?: 'multiple';
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
};

type SingleChipGroupProps = ToggleChipGroupBaseProps & {
  type: 'single';
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
};

export type ToggleChipGroupProps = MultipleChipGroupProps | SingleChipGroupProps;

function SingleChipGroup({ value, defaultValue = '', onValueChange, ...props }: Omit<SingleChipGroupProps, 'type'>) {
  const [ownValue, setOwnValue] = useState(defaultValue);
  const choose = (next: string) => {
    if (next) {
      setOwnValue(next);
      onValueChange?.(next);
    }
  };

  return <SingleChipGroupRoot type="single" value={value ?? ownValue} onValueChange={choose} {...props} />;
}

export function ToggleChipGroup(props: ToggleChipGroupProps) {
  const labelId = useFieldLabelId();
  const labelledBy = props['aria-label'] ? undefined : labelId;

  if (props.type === 'single') {
    const { type: _, ...single } = props;
    return <SingleChipGroup aria-labelledby={labelledBy} {...single} />;
  }
  const { type: _, ...multiple } = props;
  return <ToggleChipGroupRoot type="multiple" aria-labelledby={labelledBy} {...multiple} />;
}

export type ToggleChipGroupItemProps = Omit<ComponentProps<typeof ToggleGroup.Item>, 'asChild'> & {
  tone?: Tone;
  icon?: ReactNode;
};

export function ToggleChipGroupItem({ tone = Tone.Neutral, icon, children, ...props }: ToggleChipGroupItemProps) {
  return (
    <ToggleGroup.Item asChild {...props}>
      <ChipButton type="button" {...toneProps(tone)}>
        {icon}
        {children}
      </ChipButton>
    </ToggleGroup.Item>
  );
}
