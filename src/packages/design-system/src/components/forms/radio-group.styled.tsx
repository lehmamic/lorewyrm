import { css, styled } from 'next-yak';
import { RadioGroup } from 'radix-ui';

import { focusRing } from '../../styles/focus';

export const RadioGroupRoot = styled(RadioGroup.Root)<{ $horizontal?: boolean }>`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);

  ${({ $horizontal }) =>
    $horizontal &&
    css`
      flex-direction: row;
      flex-wrap: wrap;
      gap: var(--space-4);
    `}
`;

export const RadioItem = styled(RadioGroup.Item)`
  display: grid;
  flex: none;
  place-items: center;
  width: calc(var(--icon-size-md) + var(--space-0-5));
  height: calc(var(--icon-size-md) + var(--space-0-5));
  margin-top: var(--space-px);
  padding: 0;
  border: var(--border-width-thick) solid var(--border-strong);
  border-radius: var(--radius-full);
  background: var(--surface);
  cursor: pointer;
  transition: var(--transition-colors);
  ${focusRing};

  &:hover:not(:disabled) {
    border-color: var(--accent);
  }

  &[data-state='checked'] {
    border-color: transparent;
    background: var(--grad-brand);
  }

  &:disabled {
    cursor: not-allowed;
  }
`;

export const RadioIndicator = styled(RadioGroup.Indicator)`
  width: var(--space-1-5);
  height: var(--space-1-5);
  border-radius: var(--radius-full);
  background: var(--on-accent);
`;
