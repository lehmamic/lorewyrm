import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { Badge, TableBody, TableHead, TableRow, Tone, VisuallyHidden } from '@lorewyrm/design-system';

import { PluginText } from '../links/plugin-text';
import { useMeasures } from '../measures/use-measures';
import type { EntryDetails, EntryHint } from './entry-details';
import {
  DetailsArea,
  DetailsCell,
  DetailsHead,
  DetailsHint,
  DetailsKind,
  DetailsLabel,
  DetailsMarks,
  DetailsRow,
  DetailsTableRoot,
} from './entry-details-table.styled';
import { useHintParts } from './use-hint-text';
import { useWeightText } from './use-weight-text';

export type DetailColumns = {
  sort?: boolean;
  before: boolean;
  weight: boolean;
  price: boolean;
  hints: boolean;
  actions: boolean;
};

export function filledDetailColumns(all: readonly EntryDetails[]) {
  return {
    weight: all.some(({ weight }) => weight !== null),
    price: all.some(({ price }) => price !== null),
    hints: all.some(({ hints }) => hints.length > 0),
  };
}

export type EntryDetailsRow = {
  key: string;
  // The entry of the row, which its notes never link.
  entryId?: string;
  details: EntryDetails;
  count: number;
  // The id of what the row moves with, and its handle on the first such row.
  reorderItem?: string;
  sort?: ReactNode;
  before?: ReactNode;
  name: ReactNode;
  quantity: ReactNode;
  actions?: ReactNode;
  marks?: readonly string[];
};

type ColumnId = 'sort' | 'before' | 'name' | 'weight' | 'quantity' | 'price' | 'hints' | 'actions';

function Hint({ hint, entryId }: { hint: EntryHint; entryId?: string }) {
  const { label, value } = useHintParts()(hint);

  return (
    <DetailsHint>
      {label === null ? (
        value
      ) : (
        <>
          {`${label}: `}
          <PluginText self={entryId} isTermList={hint.isTermList}>
            {value}
          </PluginText>
        </>
      )}
    </DetailsHint>
  );
}

type EntryDetailsTableProps = {
  label: string;
  beforeTitle: string;
  columns: DetailColumns;
  rows: readonly EntryDetailsRow[];
};

// Why: the explicit roles keep the table semantics where the rows are stacked with CSS in a narrow area.
export function EntryDetailsTable({ label, beforeTitle, columns, rows }: EntryDetailsTableProps) {
  const { t } = useLingui();
  const measures = useMeasures();
  const weightText = useWeightText();
  const titles: Record<ColumnId, string> = {
    sort: t({ message: 'Order', context: 'items' }),
    before: beforeTitle,
    name: t`Name`,
    weight: t({ message: 'Weight', context: 'items' }),
    quantity: t({ message: 'Quantity', context: 'items' }),
    price: t({ message: 'Price', context: 'items' }),
    hints: t({ message: 'Notes', context: 'items' }),
    actions: t`Actions`,
  };
  const isShown: Record<ColumnId, boolean> = { sort: false, name: true, quantity: true, ...columns };
  const shown = (Object.keys(titles) as ColumnId[]).filter((column) => isShown[column]);
  const cellsOf = ({ entryId, details, count, sort, before, name, quantity, actions, marks = [] }: EntryDetailsRow) => {
    const { kind, weight, price, hints } = details;
    const cells: Record<ColumnId, ReactNode> = {
      sort,
      before,
      name: (
        <>
          {name}
          {kind && <DetailsKind>{measures.text(kind)}</DetailsKind>}
        </>
      ),
      weight: weight && weightText({ label: weight.label, amount: weight.amount * count }),
      quantity,
      price,
      hints: (marks.length > 0 || hints.length > 0) && (
        <>
          {marks.length > 0 && (
            <DetailsMarks>
              {marks.map((mark) => (
                <Badge key={mark} tone={Tone.Accent}>
                  {mark}
                </Badge>
              ))}
            </DetailsMarks>
          )}
          {hints.map((hint) => (
            <Hint key={hint.id} hint={hint} entryId={entryId} />
          ))}
        </>
      ),
      actions,
    };
    return cells;
  };

  return (
    <DetailsArea>
      <DetailsTableRoot role="table" aria-label={label}>
        <DetailsHead role="rowgroup">
          <TableRow role="row">
            {shown.map((column) => (
              <TableHead key={column} role="columnheader" data-column={column}>
                {column === 'actions' || column === 'sort' ? (
                  <VisuallyHidden>{titles[column]}</VisuallyHidden>
                ) : (
                  titles[column]
                )}
              </TableHead>
            ))}
          </TableRow>
        </DetailsHead>
        <TableBody role="rowgroup">
          {rows.map((row) => {
            const cells = cellsOf(row);
            return (
              <DetailsRow
                key={row.key}
                role="row"
                data-row={row.key}
                data-reorder-item={row.reorderItem}
                data-plain={!columns.weight && !columns.price && !columns.hints ? true : undefined}
              >
                {shown.map((column) => (
                  <DetailsCell key={column} role={column === 'name' ? 'rowheader' : 'cell'} data-column={column}>
                    {cells[column] && (
                      <>
                        {(column === 'weight' || column === 'quantity' || column === 'price') && (
                          <DetailsLabel aria-hidden>{titles[column]}</DetailsLabel>
                        )}
                        {cells[column]}
                      </>
                    )}
                  </DetailsCell>
                ))}
              </DetailsRow>
            );
          })}
        </TableBody>
      </DetailsTableRoot>
    </DetailsArea>
  );
}
