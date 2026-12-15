import { css, styled } from 'next-yak';
import { ToggleGroup } from 'radix-ui';

import { focusRing } from '../../styles/focus';
import { ControlSize } from '../core/control-size';

export const SegmentedRoot = styled(ToggleGroup.Root)<{ $fullWidth?: boolean }>`
  display: inline-flex;
  gap: var(--space-0-5);
  padding: var(--space-0-5);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface-2);

  ${({ $fullWidth }) =>
    $fullWidth &&
    css`
      display: flex;
      width: 100%;
    `}
`;

export const SegmentedItem = styled(ToggleGroup.Item)<{ $size: ControlSize }>`
  display: inline-flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: var(--space-1-5);
  height: calc(var(--control-height-md) - var(--space-1) - var(--border-width) * 2);
  padding: 0 var(--space-3);
  border: 0;
  border-radius: var(--radius-xs);
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  white-space: nowrap;
  cursor: pointer;
  transition: var(--transition-colors);
  ${focusRing};

  ${({ $size }) =>
    $size === ControlSize.Small &&
    css`
      height: calc(var(--control-height-sm) - var(--space-1) - var(--border-width) * 2);
      padding: 0 var(--space-2-5);
      font-size: var(--font-size-xs);
    `}

  &:hover:not(:disabled):not([data-state='on']) {
    background: var(--hover);
    color: var(--text);
  }

  &[data-state='on'] {
    background: var(--surface-3);
    box-shadow: var(--shadow-xs);
    color: var(--text);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  & > svg {
    flex: none;
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;
