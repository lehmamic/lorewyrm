import { css } from 'next-yak';

import { popIn, popOut } from './motion';

export const popoverSurface = css`
  z-index: var(--z-popover);
  border: var(--border-width) solid var(--border-strong);
  border-radius: var(--radius-md);
  background: var(--surface-overlay);
  box-shadow: var(--shadow-popover);
  color: var(--text);
  font-size: var(--font-size-sm);
  overscroll-behavior: contain;
  transform-origin: var(--radix-popper-transform-origin, top center);

  &[data-state='open'] {
    animation: ${popIn} var(--duration-fast) var(--ease-out);
  }

  &[data-state='closed'] {
    animation: ${popOut} var(--duration-instant) var(--ease-in);
  }
`;

export const listItem = css`
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-height: var(--control-height-sm);
  padding: var(--space-1-5) var(--space-2-5);
  border-radius: var(--radius-sm);
  color: var(--text-2);
  cursor: pointer;
  outline: none;
  user-select: none;
  transition: var(--transition-colors);

  &[data-highlighted],
  &[data-selected='true'] {
    background: var(--hover);
    color: var(--text);
  }

  &[data-disabled]:not([data-disabled='false']) {
    opacity: 0.45;
    cursor: not-allowed;
  }

  & > svg {
    flex: none;
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
    color: var(--muted);
  }
`;

export const groupLabel = css`
  padding: var(--space-2) var(--space-2-5) var(--space-1);
  color: var(--muted);
  font-size: var(--font-size-2xs);
  font-weight: var(--font-weight-semibold);
  letter-spacing: var(--tracking-wide);
  text-transform: uppercase;
`;

export const separatorLine = css`
  height: var(--border-width);
  margin: var(--space-1) calc(var(--space-1) * -1);
  background: var(--border);
`;
