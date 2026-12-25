import { type ReactNode, useRef } from 'react';

import { measureRows } from './print-fit';
import { PrintNote } from './print-note';
import {
  PrintTableBox,
  PrintTableCell,
  PrintTableColumn,
  PrintTableHead,
  PrintTableRoot,
  PrintTableRow,
} from './print-table.styled';
import { type PartFitting, useFitStep } from './use-print-fit';

export type PrintTableRowData = { key: string; cells: ReactNode[] };

export type PrintTableSize = { rowCount?: number; rowHeight?: number; fitting?: PartFitting };

type PrintTableProps = PrintTableSize & {
  label: string;
  columns: readonly { label: string; share: number }[];
  rows: readonly PrintTableRowData[];
  blankCells?: ReactNode[];
};

const unfitted: PartFitting = { fit: { kind: 'measuring' }, isPlaced: false, onFit: () => undefined };

export function PrintTable({
  label,
  columns,
  rows,
  blankCells = columns.map((_, index) => (index === 0 ? '\u00a0' : null)),
  rowCount = 0,
  rowHeight,
  fitting,
}: PrintTableProps) {
  const box = useRef<HTMLDivElement>(null);
  const { fit } = fitting ?? unfitted;
  const total = Math.max(rows.length, rowCount);
  const lines = (fit.kind === 'measuring' ? null : fit.shown) ?? total;
  const shown = rows.slice(0, lines);
  const hidden = rows.length - shown.length;
  const blank = Array.from({ length: Math.max(0, Math.min(lines, total) - rows.length) }, (_, index) => ({
    key: `blank-${index}`,
    cells: blankCells,
  }));

  useFitStep(box, { ...(fitting ?? unfitted), total, measure: measureRows });

  const table = (
    <PrintTableRoot aria-label={label} $isFilled={fitting !== undefined}>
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
        {[...shown, ...blank].map((row) => (
          <PrintTableRow key={row.key}>
            {row.cells.map((cell, index) => (
              <PrintTableCell key={columns[index]!.label} $height={rowHeight ?? null}>
                {cell}
              </PrintTableCell>
            ))}
          </PrintTableRow>
        ))}
        {hidden > 0 && (
          <PrintTableRow>
            <PrintTableCell colSpan={columns.length} $height={null}>
              <PrintNote count={hidden} />
            </PrintTableCell>
          </PrintTableRow>
        )}
      </tbody>
    </PrintTableRoot>
  );

  return fitting ? (
    <PrintTableBox ref={box} data-fit="table">
      {table}
    </PrintTableBox>
  ) : (
    table
  );
}
