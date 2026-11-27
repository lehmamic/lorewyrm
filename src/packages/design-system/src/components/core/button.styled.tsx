import { css, styled } from 'next-yak';
import { ButtonVariant } from './button-variant';

export const StyledButton = styled.button<{ $variant: ButtonVariant }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  background: var(--surface);
  color: var(--text);
  font: inherit;
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
  transition:
    background 0.15s var(--ease),
    border-color 0.15s var(--ease);

  &:hover {
    border-color: var(--border-strong);
    background: var(--hover);
  }

  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  ${({ $variant }) =>
    $variant === ButtonVariant.Primary &&
    css`
      border-color: transparent;
      background: var(--grad-brand);
      color: var(--on-accent);

      &:hover {
        border-color: transparent;
        background: var(--grad-brand-hover);
      }
    `}

  ${({ $variant }) =>
    $variant === ButtonVariant.Ghost &&
    css`
      border-color: transparent;
      background: none;
    `}
`;
