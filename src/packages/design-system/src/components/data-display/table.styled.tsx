import { css, styled } from 'next-yak';
import { Slot } from 'radix-ui';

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
  & tr:last-child :is(td, th) {
    border-bottom: 0;
  }
`;

export const TableFooter = styled.tfoot`
  border-top: var(--border-width) solid var(--divider);
  font-weight: var(--font-weight-semibold);
  color: var(--text);
`;

export const StyledTableRow = styled.tr<{ $interactive?: boolean; $selected?: boolean }>`
  transition: background-color var(--duration-fast) var(--ease-out);

  ${({ $interactive }) =>
    $interactive &&
    css`
      position: relative;
      cursor: pointer;

      &:hover {
        background: var(--hover);
      }

      &:has([data-row-action]:focus-visible) {
        outline: var(--focus-ring-width) solid var(--focus-ring-color);
        outline-offset: calc(var(--focus-ring-width) * -1);
      }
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
  border-bottom: var(--border-width) solid var(--divider);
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
  background: var(--header-bg, transparent);
  color: var(--header-text, var(--muted));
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

const rowActionStyles = css`
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: inherit;
  text-decoration: none;
  cursor: pointer;

  &:focus-visible {
    outline: none;
  }

  &::after {
    content: '';
    position: absolute;
    inset: 0;
  }
`;

export const StyledTableRowAction = styled.button`
  ${rowActionStyles};
`;

export const StyledTableRowActionSlot = styled(Slot.Root)`
  ${rowActionStyles};
`;
