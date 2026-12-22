import type { ReactNode } from 'react';

import { TableBody, TableHead, TableRow } from '@lorewyrm/design-system';

import { StackedCell, StackedHeader, StackedLabel, StackedRow, StackedTable } from './sheet-table.styled';

type SheetTableProps = {
  label: string;
  columns: string[];
  rows: { id: string; cells: ReactNode[] }[];
};

// Why: the explicit roles keep the table semantics where the rows are stacked with CSS on a narrow sheet.
export function SheetTable({ label, columns, rows }: SheetTableProps) {
  return (
    <StackedTable role="table" aria-label={label}>
      <StackedHeader role="rowgroup">
        <TableRow role="row">
          {columns.map((column) => (
            <TableHead key={column} role="columnheader">
              {column}
            </TableHead>
          ))}
        </TableRow>
      </StackedHeader>
      <TableBody role="rowgroup">
        {rows.map((row) => (
          <StackedRow key={row.id} role="row">
            {row.cells.map((cell, index) => (
              <StackedCell key={columns[index]} role={index === 0 ? 'rowheader' : 'cell'}>
                {cell !== null && (
                  <>
                    {index > 0 && <StackedLabel aria-hidden>{columns[index]}</StackedLabel>}
                    {cell}
                  </>
                )}
              </StackedCell>
            ))}
          </StackedRow>
        ))}
      </TableBody>
    </StackedTable>
  );
}
