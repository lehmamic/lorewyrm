import { Label as RadixLabel } from 'radix-ui';
import type { ComponentProps } from 'react';

import { RequiredMark, StyledLabel } from './label.styled';

export type LabelProps = ComponentProps<typeof RadixLabel.Root> & {
  required?: boolean;
  disabled?: boolean;
};

export function Label({ required, disabled, children, ...props }: LabelProps) {
  return (
    <StyledLabel data-disabled={disabled || undefined} {...props}>
      {children}
      {required && <RequiredMark aria-hidden>*</RequiredMark>}
    </StyledLabel>
  );
}
