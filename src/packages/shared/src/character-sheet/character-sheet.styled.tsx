import { css, styled } from 'next-yak';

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

export const SheetHeader = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--space-12) * 8.5)), 1fr));
  gap: var(--space-5);
  align-items: start;
`;

export const SheetBody = styled.div<{ $hasSide: boolean }>`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-6);
  align-items: start;

  ${({ $hasSide }) =>
    $hasSide &&
    css`
      @media (min-width: 1100px) {
        grid-template-columns: minmax(0, 1fr) minmax(0, calc(var(--space-12) * 6));
      }
    `}
`;

export const SheetMain = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  min-width: 0;
`;

export const SheetSide = styled.aside`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  min-width: 0;
`;
