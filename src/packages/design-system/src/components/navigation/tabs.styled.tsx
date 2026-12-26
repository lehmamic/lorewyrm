import { css, styled } from 'next-yak';
import { Tabs } from 'radix-ui';

import { mainArea } from '../../styles/breakpoint';
import { focusRingInset } from '../../styles/focus';
import { scrollStrip } from '../../styles/scroll-strip';
import { ControlSize } from '../core/control-size';
import { TabsVariant } from './tabs-variant';

type ListProps = {
  $variant: TabsVariant;
  $size: ControlSize;
};

type TabsListProps = ListProps & {
  $isWrapping: boolean;
};

export const StyledTabsList = styled(Tabs.List)<TabsListProps>`
  display: inline-flex;
  align-items: center;
  max-width: 100%;

  ${scrollStrip};

  ${({ $variant }) =>
    $variant === TabsVariant.Pill &&
    css`
      gap: var(--space-0-5);
      padding: var(--space-0-5);
      border: var(--border-width) solid var(--border);
      border-radius: var(--radius-md);
      background: var(--surface-2);
    `}

  ${({ $variant }) =>
    $variant === TabsVariant.Underline &&
    css`
      display: flex;
      gap: var(--space-4);
      border-bottom: var(--border-width) solid var(--divider);
    `}

  ${({ $isWrapping }) =>
    $isWrapping &&
    css`
      @container ${mainArea.fromTablet} {
        flex-wrap: wrap;
        row-gap: var(--space-1);
        overflow-x: visible;
      }
    `}
`;

export const StyledTabsTrigger = styled(Tabs.Trigger)<ListProps>`
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--space-1-5);
  border: 0;
  background: none;
  color: var(--muted);
  font-weight: var(--font-weight-semibold);
  white-space: nowrap;
  cursor: pointer;
  transition: var(--transition-colors);

  ${focusRingInset};

  @media (pointer: coarse) {
    justify-content: center;
    min-width: calc(var(--space-12) - var(--space-1));
    min-height: calc(var(--space-12) - var(--space-1));
  }

  &:hover:not(:disabled) {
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

  ${({ $size }) =>
    $size === ControlSize.Small
      ? css`
          font-size: var(--font-size-xs);
        `
      : css`
          font-size: var(--font-size-sm);
        `}

  ${({ $variant }) =>
    $variant === TabsVariant.Pill &&
    css`
      border-radius: var(--radius-sm);
      padding: var(--space-1-5) var(--space-3);

      &[data-state='active'] {
        background: var(--surface-3);
        box-shadow: var(--shadow-xs);
        color: var(--text);
      }

      &:hover:not(:disabled):not([data-state='active']) {
        background: var(--hover);
      }
    `}

  ${({ $variant, $size }) =>
    $variant === TabsVariant.Pill &&
    $size === ControlSize.Small &&
    css`
      padding: var(--space-1) var(--space-2-5);
    `}

  ${({ $variant }) =>
    $variant === TabsVariant.Underline &&
    css`
      margin-bottom: calc(var(--border-width) * -1);
      padding: var(--space-2) 0;
      border-bottom: calc(var(--border-width) * 2) solid transparent;

      &[data-state='active'] {
        border-bottom-color: var(--brand);
        color: var(--text);
      }
    `}
`;

export const TabsCount = styled.span`
  padding: 0 var(--space-1-5);
  border-radius: var(--radius-full);
  background: var(--surface-3);
  color: var(--text-2);
  font-size: var(--font-size-2xs);
  font-variant-numeric: tabular-nums;
  line-height: var(--line-height-normal);
  text-align: center;

  [data-state='active'] > & {
    background: var(--accent-soft);
    color: var(--accent-text);
  }
`;

export const StyledTabsContent = styled(Tabs.Content)`
  outline: none;

  &:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
    border-radius: var(--radius-xs);
  }
`;
