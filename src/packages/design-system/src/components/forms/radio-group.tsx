import { RadioGroup as RadixRadioGroup } from 'radix-ui';
import type { ComponentProps, ReactNode } from 'react';

import { ChoiceDescription, ChoiceRow, ChoiceText } from './choice.styled';
import { useFieldControl, useFieldLabelId } from './field-context';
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
  const labelId = useFieldLabelId();

  return (
    <RadioGroupRoot
      $horizontal={orientation === 'horizontal'}
      orientation={orientation}
      aria-labelledby={props['aria-label'] ? undefined : labelId}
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
