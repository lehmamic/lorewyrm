import { css, styled } from 'next-yak';
import { Switch } from 'radix-ui';
import { ControlSize } from '../core/control-size';
import { focusRing } from '../../styles/focus';

export const SwitchRoot = styled(Switch.Root)<{ $size: ControlSize }>`
  --switch-height: var(--control-height-xs);
  --switch-thumb: var(--icon-size-md);
  --switch-width: calc(var(--switch-height) + var(--switch-thumb));

  position: relative;
  flex: none;
  width: var(--switch-width);
  height: var(--switch-height);
  padding: 0;
  border: 0;
  border-radius: var(--radius-full);
  background: var(--surface-3);
  box-shadow: inset 0 0 0 var(--border-width) var(--border-strong);
  cursor: pointer;
  transition: var(--transition-colors), filter var(--duration-fast) var(--ease-out);
  ${focusRing};

  ${({ $size }) =>
    $size === ControlSize.Small &&
    css`
      --switch-height: calc(var(--icon-size-md) + var(--space-0-5));
      --switch-thumb: var(--icon-size-xs);
    `}

  &:hover:not(:disabled) {
    filter: brightness(1.12);
  }

  &[data-state='checked'] {
    background: var(--grad-brand);
    box-shadow: none;
  }

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;

export const SwitchThumb = styled(Switch.Thumb)`
  position: absolute;
  top: calc((var(--switch-height) - var(--switch-thumb)) / 2);
  left: calc((var(--switch-height) - var(--switch-thumb)) / 2);
  width: var(--switch-thumb);
  height: var(--switch-thumb);
  border-radius: var(--radius-full);
  background: var(--white);
  box-shadow: var(--shadow-xs);
  transition: transform var(--duration-base) var(--ease-spring);

  &[data-state='checked'] {
    transform: translateX(calc(var(--switch-width) - var(--switch-height)));
  }
`;

export const SwitchRow = styled.label`
  display: inline-flex;
  align-items: center;
  gap: var(--space-2-5);
  color: var(--text);
  font-size: var(--font-size-sm);
  cursor: pointer;
  user-select: none;

  &:has(:disabled) {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;
