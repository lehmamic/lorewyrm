import { useLingui } from '@lingui/react/macro';
import { type ReactNode, useId } from 'react';

import { TableBody, TableHead, TableRow } from '@lorewyrm/design-system';
import type { DerivedStats, PluginPack } from '@lorewyrm/plugin-api';

import { useLocale } from '../../i18n/locale-provider';
import { PluginText } from '../../links/plugin-text';
import { localizeDice } from '../../loot/dice-expression';
import { useMeasures } from '../../measures/use-measures';
import type { ShownAction } from '../actions';
import type { EntryTableRow } from '../entry-table';
import { BookNotAvailable } from '../features/list-picks';
import { DamageRolls, HitRoll, useActionRolls, useCheckTitle } from './action-rolls';
import { ActionPropertyList, ActionTitle } from './action-texts';
import { ActionText } from './actions-widget.styled';
import {
  AttackCell,
  AttackDetails,
  AttackName,
  AttackOrigin,
  AttackProperties,
  AttackRange,
  AttackRow,
  AttackTableArea,
  AttackTableHead,
  AttackTableRoot,
  AttackTime,
  EntryUses,
} from './attack-table.styled';
import { type EntryColumnId as ColumnId, sharedColumns } from './entry-columns';
import { ResourceUses } from './resource-uses';
import { missingValue } from './widget-props';

const actionColumns: ColumnId[] = ['name', 'range', 'hit', 'damage', 'properties'];
const entryColumns: ColumnId[] = ['name', 'time', 'range', 'hit', 'damage', 'properties'];

type Line = { key: string } & Partial<Record<ColumnId, ReactNode>>;

function useDamageRowTitle(): (action: ShownAction, isEntry: boolean) => string | null {
  const { t } = useLingui();

  return ({ checks, damage }, isEntry) => {
    const isInFirstRow = checks.length === 1 || (isEntry && checks.length === 0);
    if (damage.length === 0 || isInFirstRow) {
      return null;
    }
    return isEntry ? t`Effect` : t`Damage`;
  };
}

type AttackRowsProps = {
  action: ShownAction;
  entry: { row: EntryTableRow; origin: ReactNode } | null;
  columns: ColumnId[];
} & Pick<AttackTableProps, 'pack' | 'values'>;

function AttackRows({ action, entry, columns, pack, values }: AttackRowsProps) {
  const measures = useMeasures();
  const damageTitle = useDamageRowTitle()(action, entry !== null);
  const nameId = useId();
  const { lines, damage } = useActionRolls(action, entry !== null);
  const [only] = lines.length === 1 ? lines : [];
  const hasProperties = action.properties !== null || action.marks.length > 0;
  const damageCell = (rolls: typeof damage, circumstance?: (typeof damage)[number]['roll']['circumstance']) =>
    rolls.length > 0 ? <DamageRolls damage={rolls} circumstance={circumstance} /> : entry && missingValue;
  const firstDamage = () => {
    if (only) {
      return damageCell([...only.damage, ...damage], only.hit.roll.circumstance);
    }
    return entry && lines.length === 0 && damageCell(damage);
  };
  const uses = entry ? entry.row.uses : action.resource ? [action.resource] : [];
  const first: Line = {
    key: 'action',
    name: (
      <AttackName>
        <ActionTitle action={action} nameId={nameId} isEntryRow={entry !== null} />
        {entry?.origin && <AttackOrigin>{entry.origin}</AttackOrigin>}
        {entry?.row.isLocked && (
          <AttackOrigin>
            <BookNotAvailable />
          </AttackOrigin>
        )}
      </AttackName>
    ),
    time: entry?.row.time && <AttackTime>{measures.text(entry.row.time)}</AttackTime>,
    range: action.range && <AttackRange>{measures.text(action.range)}</AttackRange>,
    hit: only && <HitRoll {...only.hit} />,
    damage: firstDamage(),
    properties: hasProperties && (
      <AttackProperties>
        <ActionPropertyList action={action} isMeasured={entry !== null} />
      </AttackProperties>
    ),
  };
  const checks = only
    ? []
    : lines.map((line): Line => ({
        key: `check-${line.hit.roll.id}`,
        name: line.title,
        hit: <HitRoll {...line.hit} />,
        damage: damageCell(line.damage, line.hit.roll.circumstance),
      }));
  const unowned: Line[] =
    damageTitle === null ? [] : [{ key: 'damage', name: damageTitle, damage: damageCell(damage) }];
  return (
    <TableBody role="rowgroup" data-entry={entry ? true : undefined}>
      {[first, ...checks, ...unowned].map((line) => (
        <AttackRow key={line.key} role="row" data-action={line.key === 'action' || undefined}>
          {columns.map((column) => (
            <AttackCell
              key={column}
              role={column === 'name' ? 'rowheader' : 'cell'}
              aria-labelledby={column === 'name' && line.key === 'action' ? nameId : undefined}
              data-column={column}
            >
              {line[column] || null}
            </AttackCell>
          ))}
        </AttackRow>
      ))}
      {(action.description || uses.length > 0) && (
        <AttackRow role="row" data-details>
          <AttackCell role="cell" colSpan={columns.length} data-column="details">
            <AttackDetails>
              {action.description && (
                <ActionText>
                  <PluginText self={action.entry ?? undefined}>{measures.text(action.description)}</PluginText>
                </ActionText>
              )}
              {uses.map((resource) => {
                const marks = <ResourceUses key={resource.key} pack={pack} values={values} resource={resource} />;
                return entry ? <EntryUses key={resource.key}>{marks}</EntryUses> : marks;
              })}
            </AttackDetails>
          </AttackCell>
        </AttackRow>
      )}
    </TableBody>
  );
}

type AttackTableProps = {
  label: string;
  pack: PluginPack;
  values: DerivedStats['values'];
} & (
  | { kind?: 'actions'; actions: ShownAction[] }
  | {
      kind: 'entries';
      actions: EntryTableRow[];
      fieldRows: readonly EntryTableRow[];
      originOf: (row: EntryTableRow) => ReactNode;
      originTextOf: (row: EntryTableRow) => string;
    }
);

// Why: the explicit roles keep the table semantics where the rows are stacked with CSS on a narrow sheet.
export function AttackTable(props: AttackTableProps) {
  const { label, pack, values } = props;
  const { t } = useLingui();
  const { locale } = useLocale();
  const measures = useMeasures();
  const checkTitle = useCheckTitle();
  const damageRowTitle = useDamageRowTitle();
  const isEntries = props.kind === 'entries';
  const titles: Record<ColumnId, string> = {
    name: t`Name`,
    time: t({ message: 'Time', context: 'entries' }),
    range: t({ message: 'Range', context: 'actions' }),
    hit: isEntries ? t`Hit or DC` : t({ message: 'Hit', context: 'actions' }),
    damage: isEntries ? t`Effect` : t`Damage`,
    properties: isEntries ? t`Notes` : t`Properties`,
  };
  const measured = props.kind === 'entries' ? props.fieldRows : props.actions;
  const hasDamage = measured.some(
    ({ checks, damage }) => damage.length > 0 || checks.some((check) => check.damage.length > 0),
  );
  const filled: Record<ColumnId, boolean> = {
    name: true,
    time: props.kind === 'entries' && props.fieldRows.some(({ time }) => time !== null),
    range: measured.some(({ range }) => range !== null),
    hit: measured.some(({ checks }) => checks.length > 0),
    damage: isEntries || hasDamage,
    properties: measured.some(({ properties, marks }) => properties !== null || marks.length > 0),
  };
  const columns = (isEntries ? entryColumns : actionColumns).filter((column) => filled[column]);
  const titlesOf = (row: EntryTableRow) => {
    const damageTitle = damageRowTitle(row, true);
    const checks = row.checks.length > 1 ? row.checks.map(({ roll }) => checkTitle(row, roll)) : [];
    return damageTitle === null ? checks : [...checks, damageTitle];
  };
  const shared =
    props.kind === 'entries'
      ? sharedColumns({
          columns,
          titles,
          rows: props.fieldRows,
          text: (value) => localizeDice(measures.text(value), locale),
          titlesOf,
          originOf: props.originTextOf,
        })
      : null;
  const rows =
    props.kind === 'entries'
      ? props.actions.map((row) => ({ action: row, entry: { row, origin: props.originOf(row) } }))
      : props.actions.map((action) => ({ action, entry: null }));

  return (
    <AttackTableArea $tracks={shared?.tracks} $width={shared?.width}>
      <AttackTableRoot role="table" aria-label={label}>
        <AttackTableHead role="rowgroup">
          <TableRow role="row">
            {columns.map((column) => (
              <TableHead key={column} role="columnheader">
                {titles[column]}
              </TableHead>
            ))}
          </TableRow>
        </AttackTableHead>
        {rows.map(({ action, entry }) => (
          <AttackRows key={action.id} action={action} entry={entry} columns={columns} pack={pack} values={values} />
        ))}
      </AttackTableRoot>
    </AttackTableArea>
  );
}
