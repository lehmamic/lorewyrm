import { css, styled } from 'next-yak';

export const ExpandableRoot = styled.div<{ $isCompact: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
  min-width: 0;

  ${({ $isCompact }) =>
    $isCompact &&
    css`
      gap: var(--space-0-5);

      && > button {
        height: auto;
        min-height: var(--space-6);
        padding-inline: 0;
        color: var(--accent-text);
      }
    `}

  @media (pointer: coarse) {
    && > button {
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const ExpandableClip = styled.div<{ $isOpen: boolean; $isFaded: boolean; $isClipped: boolean; $lines?: number }>`
  width: 100%;
  max-height: ${({ $isOpen }) => ($isOpen ? 'none' : 'calc(var(--space-12) * 4)')};
  overflow: ${({ $isOpen }) => ($isOpen ? 'visible' : 'hidden')};
  mask-image: ${({ $isFaded }) => ($isFaded ? 'linear-gradient(to bottom, black 70%, transparent)' : 'none')};

  &:focus-within {
    mask-image: none;
  }

  /* Text that fits is not cut off, so that the focus ring of its links stays whole. */
  ${({ $isOpen, $lines }) =>
    !$isOpen &&
    $lines !== undefined &&
    css`
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: ${({ $lines }) => $lines};
      max-height: none;
      overflow: ${({ $isClipped }) => ($isClipped ? 'hidden' : 'visible')};
    `}
`;
