import { useLingui } from '@lingui/react/macro';
import { ChevronRight } from 'lucide-react';

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, VisuallyHidden } from '@lorewyrm/design-system';
import type { RollTable, RollTableResult } from '@lorewyrm/plugin-api';

import { DrawnMark, ResultList, RowRange } from './roll-table.styled';
import type { TableEntries } from './table-entry';
import { TableEntryName } from './table-entry-name';
import type { TableTexts } from './use-table-texts';

type RowResultProps = { result: RollTableResult; entries: TableEntries; texts: TableTexts };

function RowResult({ result, entries, texts }: RowResultProps) {
  if ('text' in result) {
    return texts.display(result.text);
  }
  if ('money' in result) {
    return texts.moneyDice(result.money, result.times, result.currency);
  }
  return (
    <>
      {texts.count(result.count)}
      <TableEntryName id={'entry' in result ? result.entry : result.table} entries={entries} />
    </>
  );
}

type RollTableRowsProps = {
  name: string;
  table: RollTable;
  drawn: number | null;
  entries: TableEntries;
  texts: TableTexts;
};

export function RollTableRows({ name, table, drawn, entries, texts }: RollTableRowsProps) {
  const { t } = useLingui();

  return (
    <Table aria-label={t`Rows of ${name}`}>
      <TableHeader>
        <TableRow>
          <TableHead>{texts.dice(table.dice)}</TableHead>
          <TableHead>{t`Result`}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {table.rows.map((row, index) => (
          <TableRow key={index} selected={index === drawn} aria-current={index === drawn ? 'true' : undefined}>
            <TableCell>
              <RowRange>
                {index === drawn ? (
                  <DrawnMark>
                    <ChevronRight aria-hidden />
                    {texts.range(row)}
                    <VisuallyHidden> ({t`drawn`})</VisuallyHidden>
                  </DrawnMark>
                ) : (
                  texts.range(row)
                )}
              </RowRange>
            </TableCell>
            <TableCell>
              <ResultList>
                {row.results.map((result, position) => (
                  <li key={position}>
                    <RowResult result={result} entries={entries} texts={texts} />
                  </li>
                ))}
              </ResultList>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
