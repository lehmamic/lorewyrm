import { Slot } from 'radix-ui';
import type { ButtonHTMLAttributes, MouseEvent, ReactNode, Ref } from 'react';

import { ButtonSpinnerOverlay, HiddenWhileLoading, StyledButton, StyledButtonSlot } from './button.styled';
import { ButtonVariant } from './button-variant';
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
    const inactive = disabled || isLoading;
    const { onClick, ...slotProps } = props;

    return (
      <StyledButtonSlot
        $variant={variant}
        $size={size}
        $fullWidth={fullWidth}
        aria-disabled={inactive || undefined}
        aria-busy={isLoading || undefined}
        onClick={(event: MouseEvent<HTMLButtonElement>) => {
          if (inactive) {
            event.preventDefault();
            return;
          }

          onClick?.(event);
        }}
        {...slotProps}
      >
        {iconStart}
        <Slot.Slottable>{children}</Slot.Slottable>
        {isLoading ? <Spinner /> : iconEnd}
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
