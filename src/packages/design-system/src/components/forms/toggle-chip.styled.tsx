import { styled } from 'next-yak';
import { ToggleGroup } from 'radix-ui';

import { focusRing } from '../../styles/focus';

export const ToggleChipGroupRoot = styled(ToggleGroup.Root)`
  display: inline-flex;
  flex-wrap: wrap;
  gap: var(--space-1-5);
`;

export const SingleChipGroupRoot = styled(ToggleGroup.Root)`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);

  @media (pointer: coarse) {
    & > button {
      justify-content: center;
      min-width: calc(var(--space-12) - var(--space-1));
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const ChipButton = styled.button<{ $color: string; $soft: string; $border: string }>`
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  max-width: 100%;
  min-height: var(--control-height-xs);
  padding: var(--space-0-5) var(--space-2-5);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-full);
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-medium);
  text-align: start;
  overflow-wrap: anywhere;
  cursor: pointer;
  transition: var(--transition-colors);
  ${focusRing};

  &:hover:not(:disabled):not([data-state='on']) {
    border-color: var(--border-strong);
    color: var(--text);
  }

  &[data-state='on'] {
    border-color: ${({ $border }) => $border};
    background: ${({ $soft }) => $soft};
    color: var(--text);
  }

  &[data-state='on'] > svg {
    color: ${({ $color }) => $color};
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  & > svg {
    flex: none;
    width: var(--icon-size-xs);
    height: var(--icon-size-xs);
  }
`;
