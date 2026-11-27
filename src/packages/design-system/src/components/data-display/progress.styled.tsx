import { css, styled } from 'next-yak';
import { Progress } from 'radix-ui';
import { toneColor } from '../../styles/tone';
import { Tone } from '../core/tone';
import { ProgressSize } from './progress-size';

export const ProgressRoot = styled(Progress.Root)<{ $size: ProgressSize }>`
  position: relative;
  width: 100%;
  overflow: hidden;
  border-radius: var(--radius-full);
  background: var(--surface-3);
  isolation: isolate;

  ${({ $size }) =>
    $size === ProgressSize.Small &&
    css`
      height: var(--space-1);
    `}

  ${({ $size }) =>
    $size === ProgressSize.Medium &&
    css`
      height: var(--space-1-5);
    `}
`;

export const ProgressIndicator = styled(Progress.Indicator)<{ $tone: Tone; $offset: string }>`
  width: 100%;
  height: 100%;
  border-radius: inherit;
  background: ${({ $tone }) => ($tone === Tone.Brand ? 'var(--grad-brand)' : toneColor($tone))};
  transform: translateX(${({ $offset }) => $offset});
  transform-origin: left center;
  transition: transform var(--duration-slower) var(--ease-out);
`;
