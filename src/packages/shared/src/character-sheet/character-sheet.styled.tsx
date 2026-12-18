import { styled } from 'next-yak';

export const SheetRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  min-width: 0;
`;

export const SheetPanel = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  padding-top: var(--space-4);
`;

export const TabsScroller = styled.div`
  max-width: 100%;
  overflow-x: auto;
`;
