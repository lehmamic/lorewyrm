import { styled } from 'next-yak';

export const ReaderPanel = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
  max-height: calc(100dvh - var(--layout-shell-top-height) - var(--space-16) * 3);
  overflow-y: auto;
  overscroll-behavior: contain;

  @container (max-width: 760px) {
    max-height: var(--popover-max-height);
  }
`;

export const ReaderAttribution = styled.div`
  --measure-prose: 100%;

  margin-top: var(--space-6);

  &:empty {
    display: none;
  }
`;
