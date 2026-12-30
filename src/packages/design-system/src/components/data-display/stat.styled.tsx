import { css, styled } from 'next-yak';

const aboveAction = css`
  & button,
  & a {
    position: relative;
    z-index: 1;
  }
`;

const statCard = css`
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: 1fr auto 1fr;
  row-gap: var(--space-0-5);
  justify-items: center;
  min-width: 0;
  padding: var(--space-2);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  text-align: center;
`;

export const StatRoot = styled.div<{ $hasAction: boolean }>`
  ${statCard};

  ${({ $hasAction }) =>
    $hasAction &&
    css`
      grid-template-columns: var(--space-4) minmax(0, 1fr) var(--space-4);
      transition: var(--transition-colors);

      &:has([data-stat-action] button:hover:not(:disabled):not([aria-disabled='true']):not([data-state='open'])) {
        border-color: var(--border-strong);
      }

      &:has([data-stat-action] button[data-state='open']) {
        border-color: var(--accent);
      }
    `}
`;

export const StatLabel = styled.span<{ $hasAction: boolean }>`
  display: flex;
  grid-row: 1;
  grid-column: 1 / -1;
  align-items: center;
  align-self: start;
  justify-content: center;
  gap: var(--space-1-5);
  min-width: 0;
  max-width: 100%;
  color: var(--muted);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-medium);
  line-height: var(--line-height-snug);
  overflow-wrap: anywhere;
  hyphens: auto;

  & svg {
    flex: none;
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }

  ${aboveAction};

  & button,
  & a {
    text-align: inherit;
  }

  ${({ $hasAction }) =>
    $hasAction &&
    css`
      /* Room for the target of the link, so that it ends above the value, which belongs to the action. */
      @media (pointer: coarse) {
        &:has(button, a) {
          padding-block-end: calc((var(--space-12) - var(--space-1) - 1lh) / 2);
        }
      }
    `}
`;

function valueSize(length: number): string {
  if (length <= 3) {
    return 'var(--font-size-2xl)';
  }
  return length <= 4 ? 'var(--font-size-xl)' : 'var(--font-size-lg)';
}

export const StatValue = styled.span<{ $hasAction: boolean; $length: number }>`
  grid-row: 2;
  grid-column: 1 / -1;
  min-width: 0;
  max-width: 100%;
  color: var(--text);
  font-size: ${({ $length }) => valueSize($length)};
  font-weight: var(--font-weight-bold);
  font-variant-numeric: tabular-nums;
  line-height: var(--line-height-tight);
  overflow-wrap: anywhere;

  ${aboveAction};

  &:has(button) {
    display: flex;
    justify-content: center;
  }

  ${({ $hasAction }) =>
    $hasAction &&
    css`
      grid-column: 2;

      /* A control needs more room than a number and may use the empty column at the start. */
      &:has(button) {
        grid-column: 1 / 3;
      }
    `}
`;

export const StatHint = styled.span`
  grid-row: 3;
  grid-column: 1 / -1;
  align-self: start;
  max-width: 100%;
  color: var(--muted);
  font-size: var(--font-size-xs);
  overflow-wrap: anywhere;

  ${aboveAction};

  & button {
    vertical-align: middle;
  }
`;

export const StatToggleCard = styled.div<{ $isPressed: boolean }>`
  ${statCard};
  transition: var(--transition-colors);

  &:has(> button:hover) {
    border-color: var(--border-strong);
  }

  ${({ $isPressed }) =>
    $isPressed &&
    css`
      &,
      &:has(> button:hover) {
        border-color: var(--accent);
      }

      & {
        background: var(--accent-soft);
      }

      & > span,
      & > button > span:last-child {
        color: var(--text);
      }
    `}
`;

/* Unpositioned, so that the hit area below reaches the whole card. */
export const StatToggleButton = styled.button`
  display: grid;
  grid-row: 2 / -1;
  grid-column: 1 / -1;
  grid-template-rows: subgrid;
  justify-items: center;
  min-width: 0;
  max-width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  font: inherit;
  cursor: pointer;
  touch-action: manipulation;

  & > span:last-child {
    grid-row: 2;
  }

  &::after {
    position: absolute;
    border-radius: var(--radius-md);
    content: '';
    inset: 0;
  }

  &:focus-visible {
    outline: none;
  }

  &:focus-visible::after {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
`;

export const StatToggleMark = styled.span<{ $isPressed: boolean }>`
  display: flex;
  align-items: center;
  justify-content: center;
  height: calc(var(--font-size-2xl) * var(--line-height-tight));
  color: ${({ $isPressed }) => ($isPressed ? 'var(--accent-text)' : 'var(--muted)')};

  & svg {
    width: var(--icon-size-lg);
    height: var(--icon-size-lg);
  }
`;

export const StatAction = styled.span`
  display: inline-flex;
  grid-row: 1 / -1;
  grid-column: 3;
  align-self: center;
  justify-self: end;
  margin-inline-end: calc(var(--space-2) * -1);

  /* Unpositioned and unmoved, so that the hit area below reaches the whole card. */
  & button {
    position: static;
    justify-content: flex-end;
    padding-inline-end: var(--space-1-5);
  }

  /* On touch the button lies over value and hint, so the card shows its states. */
  & button:hover:not(:disabled):not([aria-disabled='true']),
  & button[data-state='open'] {
    background: transparent;
  }

  & button::after {
    position: absolute;
    border-radius: var(--radius-md);
    content: '';
    inset: 0;
  }

  & button:focus-visible {
    outline: none;
  }

  & button:focus-visible::after {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }

  & button:active:not(:disabled):not([aria-disabled='true']) {
    transform: none;
  }
`;
