import type { HeaderColumn, HeaderLayout } from '@lorewyrm/plugin-api';

export type ArrangedRow = readonly HeaderColumn[];

export const columnWidths = { narrow: 240, normal: 320, wide: 400 };

export const oneColumnBelow = 560;

export const columnGap = 16;

const widthOf = ({ width = 'normal' }: HeaderColumn) => columnWidths[width];

const neededWidth = (row: ArrangedRow) =>
  row.reduce((sum, column) => sum + widthOf(column), columnGap * (row.length - 1));

function wrapped(row: ArrangedRow, width: number): ArrangedRow[] {
  return row.reduce<HeaderColumn[][]>((lines, column) => {
    const line = lines.at(-1);
    if (line && neededWidth([...line, column]) <= width) {
      line.push(column);
    } else {
      lines.push([column]);
    }
    return lines;
  }, []);
}

export function arrange({ rows, compact }: HeaderLayout, width: number | null): ArrangedRow[] {
  const asWritten = rows.map(({ columns }) => columns);
  if (width === null) {
    return asWritten;
  }
  const inCompactOrder = (columns: ArrangedRow) =>
    compact ? [...columns].sort((a, b) => compact.indexOf(a.id) - compact.indexOf(b.id)) : columns;

  if (width < oneColumnBelow) {
    return inCompactOrder(asWritten.flat()).map((column) => [column]);
  }
  return asWritten.flatMap((row) => (neededWidth(row) <= width ? [row] : wrapped(inCompactOrder(row), width)));
}

export type ArrangedCell = { column: HeaderColumn; row: number; from: number; to: number };

export function gridOf(rows: readonly ArrangedRow[]): { tracks: number[]; cells: ArrangedCell[] } {
  const whole = 10_000;
  const spans = rows.flatMap((row, index) => {
    const total = row.reduce((sum, column) => sum + widthOf(column), 0);
    let before = 0;
    return row.map((column) => {
      const start = Math.round((before / total) * whole);
      before += widthOf(column);
      return { column, row: index + 1, start, end: Math.round((before / total) * whole) };
    });
  });
  const lines = [...new Set([0, whole, ...spans.flatMap(({ start, end }) => [start, end])])].sort((a, b) => a - b);

  return {
    tracks: lines.slice(1).map((line, index) => line - lines[index]!),
    cells: spans.map(({ column, row, start, end }) => ({
      column,
      row,
      from: lines.indexOf(start) + 1,
      to: lines.indexOf(end) + 1,
    })),
  };
}
