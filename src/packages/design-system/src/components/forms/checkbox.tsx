import { Check, Lock, Minus } from 'lucide-react';
import { Checkbox as RadixCheckbox } from 'radix-ui';
import { type ComponentProps, type ReactNode, useId } from 'react';

import { CheckboxIndicator, CheckboxRoot } from './checkbox.styled';
import { ChoiceDescription, ChoiceLockedReason, ChoiceRow, ChoiceText } from './choice.styled';
import { useFieldControl } from './field-context';

export type CheckboxProps = ComponentProps<typeof RadixCheckbox.Root> & {
  label?: ReactNode;
  description?: ReactNode;
  invalid?: boolean;
  lockedReason?: ReactNode;
};

export function Checkbox({ label, description, invalid, lockedReason, className, ...props }: CheckboxProps) {
  const labelId = useId();
  const descriptionId = useId();
  const reasonId = useId();
  const control = useFieldControl({
    id: props.id,
    'aria-describedby': props['aria-describedby'],
    'aria-invalid': invalid ? true : undefined,
    disabled: props.disabled,
  });

  const describedBy = [control['aria-describedby'], description ? descriptionId : undefined, reasonId]
    .filter(Boolean)
    .join(' ');
  const locked = lockedReason
    ? {
        'aria-disabled': true,
        'aria-labelledby': label ? labelId : undefined,
        'aria-describedby': describedBy,
        onClick: (event: { preventDefault: () => void }) => event.preventDefault(),
      }
    : undefined;

  const box = (
    <CheckboxRoot className={label ? undefined : className} {...props} {...control} {...locked}>
      <CheckboxIndicator>
        <Check aria-hidden />
        <Minus aria-hidden />
      </CheckboxIndicator>
    </CheckboxRoot>
  );

  const reason = lockedReason && (
    <ChoiceLockedReason id={reasonId}>
      <Lock aria-hidden />
      {lockedReason}
    </ChoiceLockedReason>
  );

  if (!label) {
    return (
      <>
        {box}
        {reason}
      </>
    );
  }

  return (
    <ChoiceRow className={className}>
      {box}
      <ChoiceText>
        <span id={labelId}>{label}</span>
        {description && <ChoiceDescription id={descriptionId}>{description}</ChoiceDescription>}
        {reason}
      </ChoiceText>
    </ChoiceRow>
  );
}
