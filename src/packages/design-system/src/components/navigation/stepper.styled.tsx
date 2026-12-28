import { css, styled } from 'next-yak';

import { mainArea } from '../../styles/breakpoint';
import { focusRing } from '../../styles/focus';
import { StepState } from './step-state';

export const StepperList = styled.ol`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
  counter-reset: step;
`;

const stepBase = css`
  display: flex;
  align-items: center;
  gap: var(--space-2);
  position: relative;
  width: 100%;
  min-width: 0;
  min-height: var(--control-height-lg);
  padding: var(--space-2) var(--space-3);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--muted);
  font: inherit;
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  text-align: left;
  transition: var(--transition-colors);

  @media (pointer: coarse) {
    min-height: calc(var(--space-12) - var(--space-1));
  }
`;

type StepProps = {
  $state: StepState;
};

const stepState = css<StepProps>`
  ${({ $state }) =>
    $state === StepState.Current &&
    css`
      border-color: transparent;
      background:
        linear-gradient(var(--surface), var(--surface)) padding-box,
        var(--grad-brand) border-box;
      color: var(--text);
    `}

  ${({ $state }) =>
    ($state === StepState.Done || $state === StepState.Incomplete) &&
    css`
      color: var(--text-2);
    `}
`;

export const StepperItem = styled.li`
  flex: none;
  min-width: 0;

  &[aria-current] {
    flex: 1 1 auto;
  }

  @container ${mainArea.fromLaptop} {
    flex: 1 1 auto;
  }
`;

export const StepBox = styled.div<StepProps>`
  ${stepBase};
  ${stepState};
`;

export const StepButton = styled.button<StepProps>`
  ${stepBase};
  ${stepState};
  cursor: pointer;

  ${focusRing};

  &:hover {
    border-color: var(--border-strong);
    color: var(--text);
  }
`;

export const StepNumber = styled.span<StepProps>`
  display: grid;
  flex: none;
  place-items: center;
  width: var(--control-height-xs);
  height: var(--control-height-xs);
  border-radius: var(--radius-full);
  background: var(--surface-3);
  color: var(--text-2);
  font-size: var(--font-size-xs);
  font-variant-numeric: tabular-nums;

  & > svg {
    width: var(--icon-size-xs);
    height: var(--icon-size-xs);
  }

  ${({ $state }) =>
    $state === StepState.Current &&
    css`
      background: var(--grad-brand);
      color: var(--on-accent);
    `}

  ${({ $state }) =>
    $state === StepState.Done &&
    css`
      background: var(--success-soft);
      color: var(--success);
    `}

  ${({ $state }) =>
    $state === StepState.Incomplete &&
    css`
      background: var(--warning-soft);
      color: var(--warning);
    `}
`;

export const StepLabel = styled.span<StepProps>`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  ${({ $state }) =>
    $state !== StepState.Current &&
    css`
      @container ${mainArea.belowLaptop} {
        position: absolute;
        width: 1px;
        height: 1px;
        clip-path: inset(50%);
      }
    `}
`;
