import { css, keyframes, styled } from 'next-yak';

import { toneColor } from '../../styles/tone';
import { Tone } from './tone';

const ping = keyframes`
  0% {
    opacity: 0.6;
    transform: scale(1);
  }
  80%,
  100% {
    opacity: 0;
    transform: scale(2.4);
  }
`;

export const StatusDotRoot = styled.span`
  display: inline-flex;
  flex: none;
  align-items: center;
`;

export const Dot = styled.span<{ $tone: Tone; $pulse?: boolean }>`
  position: relative;
  display: inline-block;
  flex: none;
  width: var(--space-2);
  height: var(--space-2);
  border-radius: var(--radius-full);
  background: ${({ $tone }) => ($tone === Tone.Neutral ? 'var(--border-strong)' : toneColor($tone))};

  ${({ $pulse }) =>
    $pulse &&
    css`
      &::after {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: inherit;
        background: inherit;
        transform-origin: center;
        animation: ${ping} var(--duration-pulse) var(--ease-out) infinite;
      }

      @media (prefers-reduced-motion: reduce) {
        &::after {
          display: none;
        }
      }
    `}
`;

export const DotIcon = styled.span<{ $tone: Tone }>`
  display: inline-flex;
  flex: none;
  color: ${({ $tone }) => ($tone === Tone.Neutral ? 'var(--muted)' : toneColor($tone))};

  & > svg {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;
