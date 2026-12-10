import { css, styled } from 'next-yak';

import { pulse } from '../../styles/motion';
import { SkeletonShape } from './skeleton-shape';

export const StyledSkeleton = styled.span<{ $shape: SkeletonShape; $width?: string; $height?: string }>`
  display: block;
  flex: none;
  width: ${({ $width }) => $width ?? '100%'};
  height: ${({ $height }) => $height ?? 'auto'};
  border-radius: var(--radius-sm);
  background: var(--surface-3);
  animation: ${pulse} var(--duration-pulse) var(--ease-in-out) infinite;

  ${({ $shape }) =>
    $shape === SkeletonShape.Text &&
    css`
      height: 1em;
      border-radius: var(--radius-xs);
    `}

  ${({ $shape }) =>
    $shape === SkeletonShape.Circle &&
    css`
      aspect-ratio: 1;
      border-radius: var(--radius-full);
    `}

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;
