import type { ButtonHTMLAttributes } from 'react';
import { ButtonVariant } from './button-variant';
import { StyledButton } from './button.styled';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
};

export function Button({ variant = ButtonVariant.Default, type = 'button', ...props }: ButtonProps) {
  return <StyledButton $variant={variant} type={type} {...props} />;
}
