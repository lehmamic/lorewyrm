import { styled } from 'next-yak';

export const ExpandableRoot = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
  min-width: 0;

  @media (pointer: coarse) {
    & > button {
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const ExpandableClip = styled.div<{ $isOpen: boolean; $isFaded: boolean }>`
  width: 100%;
  max-height: ${({ $isOpen }) => ($isOpen ? 'none' : 'calc(var(--space-12) * 4)')};
  overflow: ${({ $isOpen }) => ($isOpen ? 'visible' : 'hidden')};
  mask-image: ${({ $isFaded }) => ($isFaded ? 'linear-gradient(to bottom, black 70%, transparent)' : 'none')};

  &:focus-within {
    mask-image: none;
  }
`;
