import { css, styled } from 'next-yak';

import { mainArea, viewport } from '@lorewyrm/design-system';

import { sheetColumnsWidth } from './sheet-columns-width';

export const SheetRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  min-width: 0;
  container-type: inline-size;
`;

export const SheetPanel = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  padding-top: var(--space-4);
`;

export const TabsScroller = styled.div`
  position: sticky;
  top: var(--layout-shell-top-height, var(--layout-header-height, 0px));
  z-index: 1;
  background: var(--sheet-surface, var(--bg));

  @media ${viewport.fromTablet} {
    & > [role='tablist'] {
      flex-wrap: wrap;
      row-gap: 0;
      overflow-x: visible;
    }
  }
`;

export const SheetHeader = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--space-12) * 8.5)), 1fr));
  gap: var(--space-5);
  align-items: start;
`;

export const SheetColumns = styled.div<{ $hasStartTab: boolean }>`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-5) var(--space-6);
  align-items: start;

  ${({ $hasStartTab }) =>
    $hasStartTab
      ? css`
          grid-template-areas: 'main';
        `
      : css`
          grid-template-areas: 'start' 'main' 'side';

          @container (min-width: ${sheetColumnsWidth}px) {
            grid-template-columns: minmax(calc(var(--space-12) * 7), 5fr) minmax(0, 8fr);
            grid-template-rows: auto 1fr;
            grid-template-areas: 'start main' 'side main';
          }
        `}
`;

export const SheetStart = styled.div`
  grid-area: start;
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  min-width: 0;
`;

export const SheetBelow = styled.div`
  grid-area: side;
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  min-width: 0;
`;

export const SheetBody = styled.div<{ $hasSide: boolean }>`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-6);
  align-items: start;

  ${({ $hasSide }) =>
    $hasSide &&
    css`
      @container ${mainArea.fromLaptop} {
        grid-template-columns: minmax(0, 1fr) minmax(0, calc(var(--space-12) * 6));
      }
    `}
`;

export const SheetMain = styled.div<{ $isBesideStart: boolean }>`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  min-width: 0;
  container-type: inline-size;

  ${({ $isBesideStart }) =>
    $isBesideStart &&
    css`
      grid-area: main;
    `}
`;

export const SheetSide = styled.aside`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  min-width: 0;
`;

export const SheetAttribution = styled.footer`
  padding-top: var(--space-4);
  border-top: var(--border-width) solid var(--divider);
  color: var(--muted);
  font-size: var(--font-size-xs);
`;
