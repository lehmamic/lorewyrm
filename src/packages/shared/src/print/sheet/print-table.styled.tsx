import { css, styled } from 'next-yak';

export const PrintTableBox = styled.div`
  flex: 1;
  min-height: 0;
  margin: calc(var(--print-unit) * 3 * var(--print-density-spacing, 1)) calc(var(--print-unit) * 5) 0;

  &[data-natural] {
    flex: none;
  }

  &[data-natural] > table {
    height: auto;
  }
`;

export const PrintTableRoot = styled.table<{ $isFilled: boolean }>`
  width: 100%;
  height: ${({ $isFilled }) => ($isFilled ? '100%' : 'auto')};
  border-collapse: collapse;
  table-layout: fixed;
  font-size: max(var(--print-font-size-min), calc(var(--print-unit) * 7 * var(--print-density-text, 1)));
  line-height: 1.1;
`;

export const PrintTableColumn = styled.col<{ $share: number }>`
  width: ${({ $share }) => $share}%;
`;

export const PrintTableHead = styled.th`
  padding: 0 calc(var(--print-unit) * 2) calc(var(--print-unit) * 1);
  color: var(--print-ink-muted);
  font-size: max(var(--print-font-size-min), calc(var(--print-unit) * 5.5 * var(--print-density-text, 1)));
  font-weight: var(--font-weight-medium);
  text-align: left;
  vertical-align: bottom;
`;

export const PrintTableRow = styled.tr`
  break-inside: avoid;
`;

export const PrintTableCell = styled.td<{ $height: number | null }>`
  ${({ $height }) =>
    $height !== null &&
    css`
      height: calc(var(--print-unit) * ${({ $height: units }) => units});
    `}
  padding: 0 calc(var(--print-unit) * 2);
  border-bottom: calc(var(--print-unit) * 0.5) solid var(--print-divider);
  vertical-align: middle;
  overflow-wrap: anywhere;
  hyphens: auto;

  & + & {
    border-left: calc(var(--print-unit) * 0.5) solid var(--print-divider);
  }
`;

export const PrintMarkedLetter = styled.span`
  display: inline-flex;
  align-items: center;
  margin-right: calc(var(--print-unit) * 3);
  color: var(--print-ink-muted);
`;
