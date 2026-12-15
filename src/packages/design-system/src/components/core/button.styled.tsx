import { css, styled } from 'next-yak';
import { Slot } from 'radix-ui';

import { focusRing } from '../../styles/focus';
import { ButtonVariant } from './button-variant';
import { ControlSize } from './control-size';

type ButtonStyleProps = {
  $variant: ButtonVariant;
  $size: ControlSize;
  $fullWidth?: boolean;
  $iconOnly?: boolean;
};

const buttonStyles = css<ButtonStyleProps>`
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: var(--space-1-5);
  border: var(--border-width) solid transparent;
  border-radius: var(--radius-sm);
  font: inherit;
  font-weight: var(--font-weight-semibold);
  line-height: 1;
  white-space: nowrap;
  text-decoration: none;
  cursor: pointer;
  user-select: none;
  touch-action: manipulation;
  transition:
    var(--transition-colors),
    transform var(--duration-instant) var(--ease-out),
    filter var(--duration-fast) var(--ease-out);

  ${focusRing};

  &:active:not(:disabled):not([aria-disabled='true']) {
    transform: translateY(var(--motion-distance-xs)) scale(0.985);
  }

  &:disabled,
  &[aria-disabled='true'] {
    opacity: 0.5;
    cursor: not-allowed;
  }

  & svg {
    flex: none;
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }

  ${({ $size }) =>
    $size === ControlSize.ExtraSmall &&
    css`
      height: var(--control-height-xs);
      padding: 0 var(--space-1-5);
      border-radius: var(--radius-xs);
      font-size: var(--font-size-xs);
      gap: var(--space-1);

      & svg {
        width: var(--icon-size-xs);
        height: var(--icon-size-xs);
      }
    `}

  ${({ $size }) =>
    $size === ControlSize.Small &&
    css`
      height: var(--control-height-sm);
      padding: 0 var(--space-2-5);
      font-size: var(--font-size-xs);
    `}

  ${({ $size }) =>
    $size === ControlSize.Medium &&
    css`
      height: var(--control-height-md);
      padding: 0 var(--space-3);
      font-size: var(--font-size-sm);
    `}

  ${({ $size }) =>
    $size === ControlSize.Large &&
    css`
      height: var(--control-height-lg);
      padding: 0 var(--space-4);
      border-radius: var(--radius-md);
      font-size: var(--font-size-base);
      gap: var(--space-2);

      & svg {
        width: var(--icon-size-md);
        height: var(--icon-size-md);
      }
    `}

  ${({ $iconOnly }) =>
    $iconOnly &&
    css`
      aspect-ratio: 1;
      padding: 0;
    `}

  ${({ $fullWidth }) =>
    $fullWidth &&
    css`
      width: 100%;
    `}

  ${({ $variant }) =>
    $variant === ButtonVariant.Primary &&
    css`
      background: var(--grad-brand);
      box-shadow: var(--shadow-brand);
      color: var(--on-accent);

      &:hover:not(:disabled):not([aria-disabled='true']) {
        background: var(--grad-brand-hover);
        box-shadow: var(--shadow-brand-strong);
      }
    `}

  ${({ $variant }) =>
    $variant === ButtonVariant.Secondary &&
    css`
      border-color: var(--border);
      background: var(--surface);
      color: var(--text);

      &:hover:not(:disabled):not([aria-disabled='true']) {
        border-color: var(--border-strong);
        background: var(--hover);
      }

      &[data-state='open'],
      &[aria-pressed='true'] {
        border-color: var(--border-strong);
        background: var(--active);
      }
    `}

  ${({ $variant }) =>
    $variant === ButtonVariant.Ghost &&
    css`
      background: transparent;
      color: var(--text-2);

      &:hover:not(:disabled):not([aria-disabled='true']) {
        background: var(--hover);
        color: var(--text);
      }

      &[data-state='open'],
      &[aria-pressed='true'] {
        background: var(--active);
        color: var(--text);
      }
    `}

  ${({ $variant }) =>
    $variant === ButtonVariant.Destructive &&
    css`
      background: var(--danger-solid);
      color: var(--on-danger);

      &:hover:not(:disabled):not([aria-disabled='true']) {
        filter: brightness(1.1);
      }

      &:focus-visible {
        outline-color: var(--danger);
      }
    `}

  ${({ $variant }) =>
    $variant === ButtonVariant.Link &&
    css`
      height: auto;
      padding: 0;
      background: none;
      color: var(--accent-text);
      text-underline-offset: var(--underline-offset);

      &:hover:not(:disabled):not([aria-disabled='true']) {
        color: var(--accent-hover);
        text-decoration: underline;
      }
    `}
`;

export const StyledButton = styled.button<ButtonStyleProps>`
  ${buttonStyles};
`;

export const StyledButtonSlot = styled(Slot.Root)<ButtonStyleProps>`
  ${buttonStyles};
`;

export const ButtonLabel = styled.span`
  display: inline-flex;
  align-items: center;
  gap: inherit;
  min-width: 0;
`;

export const ButtonSpinnerOverlay = styled.span`
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
`;

export const HiddenWhileLoading = styled.span`
  display: inline-flex;
  align-items: center;
  gap: inherit;
  opacity: 0;
`;
