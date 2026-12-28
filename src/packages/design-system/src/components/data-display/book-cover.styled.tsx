import { css, styled } from 'next-yak';

import { BookCoverSize } from './book-cover-size';
import { type CoverColor, coverGradient } from './cover-color';

export const BookCoverRoot = styled.div<{ $color: CoverColor; $size: BookCoverSize }>`
  position: relative;
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  aspect-ratio: 3 / 4;
  background: ${({ $color }) => coverGradient($color)};
  box-shadow: var(--shadow-sm);
  color: var(--on-accent);

  &::after {
    position: absolute;
    inset: 0 auto 0 0;
    background: var(--cover-spine);
    content: '';
  }

  ${({ $size }) =>
    $size === BookCoverSize.Shelf &&
    css`
      width: 100%;
      border-radius: var(--radius-xs) var(--radius-md) var(--radius-md) var(--radius-xs);

      &::after {
        width: var(--space-3);
      }
    `}

  ${({ $size }) =>
    $size === BookCoverSize.Thumbnail &&
    css`
      width: var(--space-9);
      border-radius: var(--space-0-5) var(--radius-xs) var(--radius-xs) var(--space-0-5);

      &::after {
        width: var(--space-1);
      }

      & svg {
        width: var(--icon-size-md);
        height: var(--icon-size-md);
      }
    `}
`;

export const BookCoverBoard = styled.div`
  position: absolute;
  inset: 0;
  padding: var(--space-5) var(--space-4) var(--space-4) var(--space-6);
  background: var(--cover-shade);
`;

export const BookCoverTitle = styled.span`
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 5;
  overflow: hidden;
  font-family: var(--font-heading);
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--tracking-tight);
  line-height: var(--line-height-snug);
  hyphens: auto;
  overflow-wrap: anywhere;
`;
