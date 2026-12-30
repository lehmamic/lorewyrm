import { useLingui } from '@lingui/react/macro';
import { Dices } from 'lucide-react';
import type { Ref } from 'react';

import { ButtonVariant, Text, TextColor } from '@lorewyrm/design-system';

import { ChooseRow } from './choose-row';
import {
  NestedResult,
  ResultHead,
  ResultList,
  ResultName,
  ResultNode,
  ResultRoll,
  RollControl,
  RollControls,
} from './roll-table.styled';
import { type RolledResult, type RolledTable, rootKey } from './rolled-table';
import { openTableOf, type TableEntries } from './table-entry';
import { TableEntryName } from './table-entry-name';
import type { TableTexts } from './use-table-texts';

const indentedLevels = 3;

export type RollActions = {
  rollAgain: (key: string) => void;
  choose: (key: string, rowIndex: number) => void;
};

type Surroundings = {
  entries: TableEntries;
  texts: TableTexts;
  // Null for someone who only reads
  actions: RollActions | null;
};

// Tables rolled several times by one row are told apart by a number.
function namesOf(results: readonly RolledResult[], texts: TableTexts): Map<string, string> {
  const tables = results.filter((result) => result.kind === 'table');

  return new Map(
    tables.map(({ key, tableId }) => {
      const same = tables.filter((other) => other.tableId === tableId);
      const number = same.findIndex((other) => other.key === key) + 1;
      return [key, same.length > 1 ? `${texts.tableName(tableId)} ${number}` : texts.tableName(tableId)];
    }),
  );
}

function ResultLine({ result, entries, texts }: { result: Exclude<RolledResult, RolledTable> } & Surroundings) {
  switch (result.kind) {
    case 'text':
      return texts.display(result.text);
    case 'money':
      return texts.money(result.amount, result.currency);
    case 'entry':
      return (
        <>
          {result.count > 1 && `${result.count} \u00d7 `}
          <TableEntryName id={result.entryId} entries={entries} />
        </>
      );
  }
}

type RollResultProps = Surroundings & {
  node: RolledTable;
  name: string;
  depth?: number;
  rollAgainRef?: Ref<HTMLButtonElement>;
};

export function RollResult({ node, name, depth = 0, rollAgainRef, ...surroundings }: RollResultProps) {
  const { t } = useLingui();
  const { entries, texts, actions } = surroundings;
  const { key, total, rowIndex, results } = node;
  const table = openTableOf(entries, node.tableId);
  const names = namesOf(results, texts);
  const isRolled = rowIndex !== null || total !== null;
  const dice = table ? texts.dice(table.dice) : '';
  const rolled = () => {
    if (!table) {
      return entries.get(node.tableId)?.restricted ? t`Locked` : t`Unknown`;
    }
    if (!isRolled) {
      return t`Not rolled`;
    }
    return total === null ? t`Chosen` : `${dice}: ${total}`;
  };

  return (
    <ResultNode>
      <ResultHead>
        <ResultName>{name}</ResultName>
        <ResultRoll>{rolled()}</ResultRoll>
        {table && actions && (
          <RollControls>
            <RollControl
              ref={rollAgainRef}
              variant={key === rootKey ? ButtonVariant.Primary : ButtonVariant.Ghost}
              iconStart={<Dices aria-hidden />}
              aria-label={isRolled ? t`Roll again: ${name}` : t`Roll ${name}`}
              onClick={() => actions.rollAgain(key)}
            >
              {isRolled ? t`Roll again` : t`Roll`}
            </RollControl>
            <ChooseRow
              label={t`Choose a row of ${name}`}
              text={t`Choose`}
              table={table}
              texts={texts}
              onChoose={(index) => actions.choose(key, index)}
            />
          </RollControls>
        )}
      </ResultHead>
      {total !== null && rowIndex === null && <Text color={TextColor.Muted}>{t`No row has this number`}</Text>}
      {results.length > 0 && (
        <ResultList>
          {results.map((result) =>
            result.kind === 'table' ? (
              <NestedResult key={result.key} $isIndented={depth < indentedLevels}>
                <RollResult {...surroundings} node={result} name={names.get(result.key)!} depth={depth + 1} />
              </NestedResult>
            ) : (
              <li key={result.key}>
                <ResultLine {...surroundings} result={result} />
              </li>
            ),
          )}
        </ResultList>
      )}
    </ResultNode>
  );
}
