import { styled } from 'next-yak';

export const ReaderPanel = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
  max-height: calc(100dvh - var(--space-16) * 4);
  overflow-y: auto;
  overscroll-behavior: contain;

  @media (max-width: 820px) {
    max-height: var(--popover-max-height);
  }
`;
