import { css } from 'next-yak';

export const fieldBase = css`
  width: 100%;
  min-width: 0;
  min-height: var(--control-height-md);
  padding: var(--space-1-5) var(--space-2-5);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--text);
  font: inherit;
  font-size: var(--font-size-base);
  transition: var(--transition-colors);

  &::placeholder {
    color: var(--muted);
  }

  &:hover:not(:disabled) {
    border-color: var(--border-strong);
  }

  &:focus-visible,
  &[data-state='open'] {
    outline: none;
    border-color: var(--accent);
    box-shadow: var(--focus-halo);
  }

  &[aria-invalid='true'] {
    border-color: var(--danger);
  }

  &[aria-invalid='true']:focus-visible {
    box-shadow: var(--focus-halo-danger);
  }

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;

export const fieldTrigger = css`
  ${fieldBase};
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  text-align: left;
  cursor: pointer;
  background: var(--surface) linear-gradient(180deg, transparent, var(--accent-soft) 400%);

  &[data-placeholder] > span:first-of-type,
  &[data-empty='true'] > span:first-of-type {
    color: var(--muted);
  }

  & > svg:last-child {
    flex: none;
    margin-left: auto;
    color: var(--muted);
    transition:
      transform var(--duration-fast) var(--ease-out),
      color var(--duration-fast) var(--ease-out);
  }

  &[data-state='open'] > svg:last-child {
    transform: rotate(180deg);
    color: var(--accent);
  }
`;
