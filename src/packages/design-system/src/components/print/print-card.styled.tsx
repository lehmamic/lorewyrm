import { css, styled } from 'next-yak';

import { PrintCardSize } from './print-card-size';

export const PrintCardGrid = styled.div<{ $size: PrintCardSize }>`
  display: grid;
  grid-template-columns: repeat(3, var(--print-card-width));
  align-items: start;
  background: var(--print-paper);

  ${({ $size }) =>
    $size === PrintCardSize.Wide &&
    css`
      grid-template-columns: repeat(2, var(--print-card-wide-width));
      gap: var(--print-card-gap);
    `}
`;

export const PrintCardRoot = styled.article<{ $size: PrintCardSize }>`
  display: flex;
  flex-direction: column;
  gap: var(--print-space-sm);
  width: var(--print-card-width);
  height: var(--print-card-height);
  padding: var(--print-card-padding);
  overflow: hidden;
  border: var(--border-width) solid var(--print-card-border);
  background: var(--print-paper);
  color: var(--print-ink);
  font-size: var(--print-font-size-sm);
  line-height: var(--line-height-tight);
  break-inside: avoid;

  --measure-prose: none;
  --font-size-base: var(--print-font-size-sm);
  --font-size-sm: var(--print-font-size-xs);
  --font-size-md: var(--print-font-size-md);
  --font-size-lg: var(--print-font-size-md);
  --font-size-xl: var(--print-font-size-md);
  --line-height-relaxed: var(--line-height-tight);
  --space-1: var(--print-space-xs);
  --space-1-5: var(--print-space-xs);
  --space-2: var(--print-space-xs);
  --space-3: var(--print-space-sm);
  --space-5: var(--print-space-md);

  & table {
    display: table;
    width: 100%;
  }

  ${({ $size }) =>
    $size === PrintCardSize.Wide &&
    css`
      width: var(--print-card-wide-width);
      height: auto;
      overflow: visible;
    `}
`;

export const PrintCardHeader = styled.header`
  flex: none;
  padding-bottom: var(--print-space-sm);
  border-bottom: var(--border-width-thick) solid var(--print-title-line);
`;

export const PrintCardTitleRow = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--print-space-sm);
`;

export const PrintCardTitle = styled.h2`
  margin: 0;
  padding: var(--print-header-padding, 0);
  background: var(--print-header-bg, transparent);
  color: var(--print-header-text, var(--print-ink));
  font-family: var(--print-heading-font);
  font-size: var(--print-font-size-lg);
  font-weight: var(--font-weight-bold);
  line-height: var(--line-height-tight);
  overflow-wrap: anywhere;
`;

export const PrintCardNote = styled.p`
  flex: none;
  margin: 0;
  color: var(--print-ink-muted);
  font-size: var(--print-font-size-xs);
`;

export const PrintCardBody = styled.div<{ $size: PrintCardSize }>`
  flex: 1;
  min-height: 0;
  overflow: hidden;

  ${({ $size }) =>
    $size === PrintCardSize.Wide &&
    css`
      overflow: visible;
    `}
`;
