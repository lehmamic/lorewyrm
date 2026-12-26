import { useLingui } from '@lingui/react/macro';
import { type ReactNode, useId } from 'react';

import { TableBody, TableHead, TableRow } from '@lorewyrm/design-system';
import type { DerivedStats, PluginPack } from '@lorewyrm/plugin-api';

import { PluginText } from '../../links/plugin-text';
import { useMeasures } from '../../measures/use-measures';
import type { ShownAction } from '../actions';
import { DamageRolls, HitRoll, useActionRolls } from './action-rolls';
import { ActionPropertyList, ActionTitle } from './action-texts';
import { ActionText } from './actions-widget.styled';
import {
  AttackCell,
  AttackDetails,
  AttackName,
  AttackProperties,
  AttackRange,
  AttackRow,
  AttackTableArea,
  AttackTableHead,
  AttackTableRoot,
} from './attack-table.styled';
import { ResourceUses } from './resource-uses';

type ColumnId = 'name' | 'range' | 'hit' | 'damage' | 'properties';

type Line = { key: string } & Partial<Record<ColumnId, ReactNode>>;

type AttackRowsProps = { action: ShownAction; columns: ColumnId[] } & Pick<AttackTableProps, 'pack' | 'values'>;

function AttackRows({ action, columns, pack, values }: AttackRowsProps) {
  const { t } = useLingui();
  const measures = useMeasures();
  const nameId = useId();
  const { lines, damage } = useActionRolls(action);
  const [only] = lines.length === 1 ? lines : [];
  const hasProperties = action.properties !== null || action.marks.length > 0;
  const damageCell = (rolls: typeof damage, circumstance?: (typeof damage)[number]['roll']['circumstance']) =>
    rolls.length > 0 && <DamageRolls damage={rolls} circumstance={circumstance} />;
  const first: Line = {
    key: 'action',
    name: (
      <AttackName>
        <ActionTitle action={action} nameId={nameId} />
      </AttackName>
    ),
    range: action.range && <AttackRange>{measures.text(action.range)}</AttackRange>,
    hit: only && <HitRoll {...only.hit} />,
    damage: only && damageCell([...only.damage, ...damage], only.hit.roll.circumstance),
    properties: hasProperties && (
      <AttackProperties>
        <ActionPropertyList action={action} />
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
  const unowned: Line[] = damage.length > 0 ? [{ key: 'damage', name: t`Damage`, damage: damageCell(damage) }] : [];
  return (
    <TableBody role="rowgroup">
      {[first, ...checks, ...(only ? [] : unowned)].map((line) => (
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
      {(action.description || action.resource) && (
        <AttackRow role="row" data-details>
          <AttackCell role="cell" colSpan={columns.length} data-column="details">
            <AttackDetails>
              {action.description && (
                <ActionText>
                  <PluginText self={action.entry ?? undefined}>{measures.text(action.description)}</PluginText>
                </ActionText>
              )}
              {action.resource && <ResourceUses pack={pack} values={values} resource={action.resource} />}
            </AttackDetails>
          </AttackCell>
        </AttackRow>
      )}
    </TableBody>
  );
}

type AttackTableProps = {
  label: string;
  actions: ShownAction[];
  pack: PluginPack;
  values: DerivedStats['values'];
};

// Why: the explicit roles keep the table semantics where the rows are stacked with CSS on a narrow sheet.
export function AttackTable({ label, actions, pack, values }: AttackTableProps) {
  const { t } = useLingui();
  const titles: Record<ColumnId, string> = {
    name: t`Name`,
    range: t({ message: 'Range', context: 'actions' }),
    hit: t({ message: 'Hit', context: 'actions' }),
    damage: t`Damage`,
    properties: t`Properties`,
  };
  const filled: Record<ColumnId, boolean> = {
    name: true,
    range: actions.some(({ range }) => range !== null),
    hit: actions.some(({ checks }) => checks.length > 0),
    damage: actions.some(({ checks, damage }) => damage.length > 0 || checks.some((check) => check.damage.length > 0)),
    properties: actions.some(({ properties, marks }) => properties !== null || marks.length > 0),
  };
  const columns = (Object.keys(titles) as ColumnId[]).filter((column) => filled[column]);

  return (
    <AttackTableArea>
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
        {actions.map((action) => (
          <AttackRows key={action.id} action={action} columns={columns} pack={pack} values={values} />
        ))}
      </AttackTableRoot>
    </AttackTableArea>
  );
}
