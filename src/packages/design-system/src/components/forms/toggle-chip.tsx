import type { ComponentProps, ReactNode } from 'react';
import { Toggle, ToggleGroup } from 'radix-ui';
import { Tone } from '../core/tone';
import { toneColor, toneSoft } from '../../styles/tone';
import { useFieldLabelId } from './field-context';
import { ChipButton, ToggleChipGroupRoot } from './toggle-chip.styled';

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

export type ToggleChipGroupProps = {
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
  'aria-label'?: string;
  'aria-labelledby'?: string;
};

export function ToggleChipGroup(props: ToggleChipGroupProps) {
  const labelId = useFieldLabelId();

  return (
    <ToggleChipGroupRoot type="multiple" aria-labelledby={props['aria-label'] ? undefined : labelId} {...props} />
  );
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
