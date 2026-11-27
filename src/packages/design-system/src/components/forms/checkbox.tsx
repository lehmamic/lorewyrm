import { Check, Minus } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { Checkbox as RadixCheckbox } from 'radix-ui';
import { ChoiceDescription, ChoiceRow, ChoiceText } from './choice.styled';
import { CheckboxIndicator, CheckboxRoot } from './checkbox.styled';
import { useFieldControl } from './field-context';

export type CheckboxProps = ComponentProps<typeof RadixCheckbox.Root> & {
  label?: ReactNode;
  description?: ReactNode;
  invalid?: boolean;
};

export function Checkbox({ label, description, invalid, className, ...props }: CheckboxProps) {
  const control = useFieldControl({
    id: props.id,
    'aria-describedby': props['aria-describedby'],
    'aria-invalid': invalid ? true : undefined,
    disabled: props.disabled,
  });

  const box = (
    <CheckboxRoot className={label ? undefined : className} {...props} {...control}>
      <CheckboxIndicator>
        {props.checked === 'indeterminate' ? <Minus aria-hidden /> : <Check aria-hidden />}
      </CheckboxIndicator>
    </CheckboxRoot>
  );

  if (!label) {
    return box;
  }

  return (
    <ChoiceRow className={className}>
      {box}
      <ChoiceText>
        {label}
        {description && <ChoiceDescription>{description}</ChoiceDescription>}
      </ChoiceText>
    </ChoiceRow>
  );
}
