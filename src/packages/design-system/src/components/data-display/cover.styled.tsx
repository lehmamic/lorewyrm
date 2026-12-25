import { css, styled } from 'next-yak';

import { type CoverColor, coverGradient, coverSolid } from './cover-color';
import { CoverSize } from './cover-size';

export const CoverRoot = styled.div<{ $color: CoverColor; $size: CoverSize }>`
  position: relative;
  display: flex;
  flex: none;
  overflow: hidden;
  background: ${({ $color }) => coverGradient($color)};
  color: var(--on-accent);

  ${({ $size }) =>
    $size === CoverSize.Banner &&
    css`
      align-items: flex-end;
      min-height: calc(var(--space-12) * 3);
      padding: var(--space-6);
      border-radius: var(--radius-lg);
    `}

  ${({ $size }) =>
    $size === CoverSize.Card &&
    css`
      align-items: flex-end;
      aspect-ratio: 16 / 7;
      padding: var(--space-3);
      border-radius: var(--radius-md) var(--radius-md) 0 0;
    `}

  ${({ $size }) =>
    $size === CoverSize.Dot &&
    css<{ $color: CoverColor }>`
      width: var(--space-2-5);
      height: var(--space-2-5);
      border-radius: var(--radius-full);
      background: ${({ $color }) => coverSolid($color)};
    `}
`;

export const CoverImage = styled.img`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
`;

export const CoverOverlay = styled.div<{ $hasStrongScrim?: boolean }>`
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
  width: 100%;

  &::before {
    position: absolute;
    inset: calc(var(--space-6) * -4) calc(var(--space-6) * -1) calc(var(--space-6) * -1);
    z-index: -1;
    background: var(--cover-scrim);
    content: '';
  }

  ${({ $hasStrongScrim }) =>
    $hasStrongScrim &&
    css`
      isolation: isolate;

      &::before {
        background: var(--cover-scrim-strong);
      }
    `}
`;
