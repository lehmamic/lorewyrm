import { css, styled } from 'next-yak';
import { focusRingInset } from '../../styles/focus';

export const TableContainer = styled.div`
  position: relative;
  width: 100%;
  overflow-x: auto;
`;

export const StyledTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: var(--font-size-sm);
  color: var(--text-2);
`;

export const TableHeader = styled.thead`
  & tr:hover {
    background: transparent;
  }
`;

export const TableBody = styled.tbody`
  & tr:last-child td {
    border-bottom: 0;
  }
`;

export const TableFooter = styled.tfoot`
  border-top: var(--border-width) solid var(--border);
  font-weight: var(--font-weight-semibold);
  color: var(--text);
`;

export const StyledTableRow = styled.tr<{ $interactive?: boolean; $selected?: boolean }>`
  transition: background-color var(--duration-fast) var(--ease-out);

  ${({ $interactive }) =>
    $interactive &&
    css`
      cursor: pointer;

      &:hover {
        background: var(--hover);
      }

      ${focusRingInset};
    `}

  ${({ $selected }) =>
    $selected &&
    css`
      background: var(--accent-soft);
      color: var(--text);

      &:hover {
        background: var(--accent-soft);
      }
    `}
`;

const cellStyles = css<{ $numeric?: boolean }>`
  padding: var(--space-2-5);
  border-bottom: var(--border-width) solid var(--border);
  text-align: left;
  vertical-align: middle;

  ${({ $numeric }) =>
    $numeric &&
    css`
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    `}
`;

export const StyledTableHead = styled.th<{ $numeric?: boolean }>`
  ${cellStyles};
  color: var(--muted);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-semibold);
  white-space: nowrap;
`;

export const StyledTableCell = styled.td<{ $numeric?: boolean }>`
  ${cellStyles};
  min-width: 0;
  overflow-wrap: break-word;
`;

export const TableCaption = styled.caption`
  padding: var(--space-2-5) 0 0;
  caption-side: bottom;
  color: var(--muted);
  font-size: var(--font-size-xs);
  text-align: left;
`;
