import { styled } from 'next-yak';
import { Checkbox } from 'radix-ui';

import { focusRing } from '../../styles/focus';

export const CheckboxRoot = styled(Checkbox.Root)`
  display: grid;
  flex: none;
  place-items: center;
  width: calc(var(--icon-size-md) + var(--space-0-5));
  height: calc(var(--icon-size-md) + var(--space-0-5));
  margin-top: var(--space-px);
  padding: 0;
  border: var(--border-width-thick) solid var(--border-strong);
  border-radius: var(--radius-xs);
  background: var(--surface);
  color: var(--on-accent);
  cursor: pointer;
  transition: var(--transition-colors);
  ${focusRing};

  &:hover:not(:disabled, [aria-disabled='true']) {
    border-color: var(--accent);
  }

  &[data-state='checked'],
  &[data-state='indeterminate'] {
    border-color: transparent;
    background: var(--grad-brand);
  }

  &[aria-invalid='true'] {
    border-color: var(--danger);
  }

  &:disabled {
    cursor: not-allowed;
  }

  &[aria-disabled='true'] {
    border-style: dashed;
    cursor: not-allowed;
  }
`;

export const CheckboxIndicator = styled(Checkbox.Indicator)`
  display: grid;
  place-items: center;

  & > svg {
    width: var(--icon-size-xs);
    height: var(--icon-size-xs);
    stroke-width: 3;
  }

  &[data-state='checked'] > svg:last-child,
  &[data-state='indeterminate'] > svg:first-child {
    display: none;
  }
`;
