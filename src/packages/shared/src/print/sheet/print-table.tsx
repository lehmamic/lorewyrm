import type { ReactNode } from 'react';

import { PrintTableCell, PrintTableColumn, PrintTableHead, PrintTableRoot, PrintTableRow } from './print-table.styled';

export type PrintTableRowData = { key: string; cells: ReactNode[] };

type PrintTableProps = {
  label: string;
  columns: readonly { label: string; share: number }[];
  rows: readonly PrintTableRowData[];
  rowHeight: number;
  rowCount?: number;
};

export function PrintTable({ label, columns, rows, rowHeight, rowCount = rows.length }: PrintTableProps) {
  const blank = Array.from({ length: Math.max(0, rowCount - rows.length) }, (_, index) => ({
    key: `blank-${index}`,
    cells: columns.map(() => null),
  }));

  return (
    <PrintTableRoot aria-label={label}>
      <colgroup>
        {columns.map((column) => (
          <PrintTableColumn key={column.label} $share={column.share} />
        ))}
      </colgroup>
      <thead>
        <tr>
          {columns.map((column) => (
            <PrintTableHead key={column.label} scope="col">
              {column.label}
            </PrintTableHead>
          ))}
        </tr>
      </thead>
      <tbody>
        {[...rows, ...blank].map((row) => (
          <PrintTableRow key={row.key}>
            {row.cells.map((cell, index) => (
              <PrintTableCell key={columns[index]!.label} $height={rowHeight}>
                {cell}
              </PrintTableCell>
            ))}
          </PrintTableRow>
        ))}
      </tbody>
    </PrintTableRoot>
  );
}
