import type { ComponentProps, ReactNode } from 'react';
import { RadioGroup as RadixRadioGroup } from 'radix-ui';
import { ChoiceDescription, ChoiceRow, ChoiceText } from './choice.styled';
import { useFieldControl } from './field-context';
import { RadioGroupRoot, RadioIndicator, RadioItem } from './radio-group.styled';

export type RadioGroupProps = ComponentProps<typeof RadixRadioGroup.Root> & {
  invalid?: boolean;
};

export function RadioGroup({ orientation, invalid, ...props }: RadioGroupProps) {
  const control = useFieldControl({
    id: props.id,
    'aria-describedby': props['aria-describedby'],
    'aria-invalid': invalid ? true : undefined,
    disabled: props.disabled,
  });

  return (
    <RadioGroupRoot
      $horizontal={orientation === 'horizontal'}
      orientation={orientation}
      {...props}
      id={control.id}
      aria-describedby={control['aria-describedby']}
      aria-invalid={control['aria-invalid']}
      aria-required={control['aria-required']}
      disabled={control.disabled}
    />
  );
}

export type RadioGroupItemProps = ComponentProps<typeof RadixRadioGroup.Item> & {
  label: ReactNode;
  description?: ReactNode;
};

export function RadioGroupItem({ label, description, className, ...props }: RadioGroupItemProps) {
  return (
    <ChoiceRow className={className}>
      <RadioItem {...props}>
        <RadioIndicator />
      </RadioItem>
      <ChoiceText>
        {label}
        {description && <ChoiceDescription>{description}</ChoiceDescription>}
      </ChoiceText>
    </ChoiceRow>
  );
}
