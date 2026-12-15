import type { InputHTMLAttributes, ReactNode, Ref } from 'react';

import { ControlSize } from '../core/control-size';
import { useFieldControl } from './field-context';
import { Adornment, GroupedInput, InputGroup, StyledInput } from './input.styled';

export type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> & {
  size?: ControlSize;
  iconStart?: ReactNode;
  iconEnd?: ReactNode;
  invalid?: boolean;
  ref?: Ref<HTMLInputElement>;
};

export function Input({ size = ControlSize.Medium, iconStart, iconEnd, invalid, className, ...props }: InputProps) {
  const control = useFieldControl({
    id: props.id,
    'aria-describedby': props['aria-describedby'],
    'aria-invalid': invalid ? true : undefined,
    disabled: props.disabled,
  });

  if (!iconStart && !iconEnd) {
    return <StyledInput data-size={size} className={className} {...props} {...control} />;
  }

  return (
    <InputGroup data-size={size} $disabled={control.disabled} className={className}>
      {iconStart && <Adornment aria-hidden>{iconStart}</Adornment>}
      <GroupedInput {...props} {...control} />
      {iconEnd && <Adornment>{iconEnd}</Adornment>}
    </InputGroup>
  );
}
