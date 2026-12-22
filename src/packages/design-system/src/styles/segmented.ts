import { css } from 'next-yak';

import { focusRing } from './focus';

export const segmentedRoot = css`
  display: inline-flex;
  gap: var(--space-0-5);
  padding: var(--space-0-5);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface-2);
`;

export const segmentedItem = css`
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

  &:hover:not([data-disabled]):not([aria-checked='true']) {
    background: var(--hover);
    color: var(--text);
  }

  &[aria-checked='true'] {
    background: var(--surface-3);
    box-shadow: var(--shadow-xs);
    color: var(--text);
  }

  &[data-disabled] {
    opacity: 0.5;
    cursor: not-allowed;
  }

  & > svg {
    flex: none;
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;

export const segmentedItemSmall = css`
  height: calc(var(--control-height-sm) - var(--space-1) - var(--border-width) * 2);
  padding: 0 var(--space-2-5);
  font-size: var(--font-size-xs);
`;
