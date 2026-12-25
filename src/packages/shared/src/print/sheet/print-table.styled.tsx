import { styled } from 'next-yak';

export const PrintTableRoot = styled.table`
  width: calc(100% - var(--print-unit) * 10);
  margin: calc(var(--print-unit) * 3) calc(var(--print-unit) * 5) 0;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: calc(var(--print-unit) * 7);
  line-height: 1.1;
`;

export const PrintTableColumn = styled.col<{ $share: number }>`
  width: ${({ $share }) => $share}%;
`;

export const PrintTableHead = styled.th`
  padding: 0 calc(var(--print-unit) * 2) calc(var(--print-unit) * 1);
  color: var(--print-ink-muted);
  font-size: calc(var(--print-unit) * 5.5);
  font-weight: var(--font-weight-medium);
  text-align: left;
  vertical-align: bottom;
`;

export const PrintTableRow = styled.tr`
  break-inside: avoid;
`;

export const PrintTableCell = styled.td<{ $height: number }>`
  height: calc(var(--print-unit) * ${({ $height }) => $height});
  padding: 0 calc(var(--print-unit) * 2);
  border-bottom: calc(var(--print-unit) * 0.5) solid var(--print-divider);
  vertical-align: middle;
  overflow-wrap: anywhere;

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
