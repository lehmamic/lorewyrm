import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { ButtonVariant } from './button-variant';
import { ButtonSpinnerOverlay, HiddenWhileLoading, StyledButton, StyledButtonSlot } from './button.styled';
import { ControlSize } from './control-size';
import { Spinner } from './spinner';

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ControlSize;
  fullWidth?: boolean;
  isLoading?: boolean;
  iconStart?: ReactNode;
  iconEnd?: ReactNode;
  asChild?: boolean;
  ref?: Ref<HTMLButtonElement>;
};

export function Button({
  variant = ButtonVariant.Secondary,
  size = ControlSize.Medium,
  fullWidth,
  isLoading,
  iconStart,
  iconEnd,
  asChild,
  type = 'button',
  disabled,
  children,
  ...props
}: ButtonProps) {
  if (asChild) {
    return (
      <StyledButtonSlot $variant={variant} $size={size} $fullWidth={fullWidth} {...props}>
        {children}
      </StyledButtonSlot>
    );
  }

  const content = (
    <>
      {iconStart}
      {children}
      {iconEnd}
    </>
  );

  return (
    <StyledButton
      $variant={variant}
      $size={size}
      $fullWidth={fullWidth}
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      {...props}
    >
      {isLoading ? (
        <>
          <HiddenWhileLoading>{content}</HiddenWhileLoading>
          <ButtonSpinnerOverlay>
            <Spinner />
          </ButtonSpinnerOverlay>
        </>
      ) : (
        content
      )}
    </StyledButton>
  );
}
