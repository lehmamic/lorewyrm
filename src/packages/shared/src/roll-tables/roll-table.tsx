import { useLingui } from '@lingui/react/macro';
import { Dices, RotateCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Alert, ButtonVariant, Spinner, Tone, VisuallyHidden } from '@lorewyrm/design-system';
import type { RollTable as Table } from '@lorewyrm/plugin-api';

import { QueryBoundary } from '../relay/query-boundary';
import { AddToLootMenu, DirectAddToLoot } from './add-to-loot';
import { CampaignLootTargets } from './campaign-loot-targets';
import { ChooseRow } from './choose-row';
import { handedItemsOf } from './handed-items';
import { namedIn } from './load-table-entries';
import type { LootTargets } from './loot-target';
import { RollPermission } from './roll-permission';
import { type RollActions, RollResult } from './roll-result';
import { useRollResult } from './roll-results';
import { ResultBlock, RollControl, RollControls, RollSection } from './roll-table.styled';
import { RollTableRows } from './roll-table-rows';
import { chooseRootRow, chooseRow, findNode, rollAgain, type RolledTable, rollTable, rootKey } from './rolled-table';
import { openTableOf, type TableEntries } from './table-entry';
import { useTableEntries } from './use-table-entries';
import { useTableTexts } from './use-table-texts';

const campaignTargets: LootTargets = { kind: 'campaign' };

type HandOverProps = {
  campaignId: string;
  targets: LootTargets;
  rolled: RolledTable;
  entries: TableEntries;
  onHandedOver?: () => void;
};

function HandOver({ campaignId, targets, rolled, entries, onHandedOver }: HandOverProps) {
  const { t } = useLingui();
  const texts = useTableTexts(entries);
  const items = handedItemsOf(rolled.results, entries, texts.handOver);

  if (items.length === 0) {
    return null;
  }

  switch (targets.kind) {
    case 'direct':
      return <DirectAddToLoot target={targets.target} items={items} onHandedOver={onHandedOver} />;
    case 'groups':
      return <AddToLootMenu groups={targets.groups} items={items} onHandedOver={onHandedOver} />;
    case 'campaign':
      return (
        <QueryBoundary
          fallback={<Spinner label={t`Loading who can get it`} />}
          errorFallback={<Alert tone={Tone.Danger} title={t`Who can get this could not be loaded`} />}
        >
          <CampaignLootTargets campaignId={campaignId} preferredEncounterIds={targets.preferredEncounterIds}>
            {(groups) => <AddToLootMenu groups={groups} items={items} onHandedOver={onHandedOver} />}
          </CampaignLootTargets>
        </QueryBoundary>
      );
  }
}

type RollTableViewProps = {
  tableId: string;
  table: Table;
  entries: TableEntries;
  campaignId: string | null;
  targets: LootTargets;
  canRoll: boolean;
  onHandedOver?: () => void;
};

function RollTableView({ tableId, table, entries, campaignId, targets, canRoll, onHandedOver }: RollTableViewProps) {
  const { t } = useLingui();
  const texts = useTableTexts(entries);
  const [rolled, setRolled] = useRollResult(campaignId, tableId);
  const [announced, setAnnounced] = useState({ number: 0, sentence: '' });
  const name = texts.tableName(tableId);

  const rollAgainRef = useRef<HTMLButtonElement>(null);
  const takesFocus = useRef(false);
  const isRolled = rolled !== null;

  // The first roll replaces the button that was pressed.
  useEffect(() => {
    if (isRolled && takesFocus.current) {
      rollAgainRef.current?.focus();
    }
    takesFocus.current = false;
  }, [isRolled]);

  const show = (next: RolledTable, key: string) => {
    takesFocus.current = !isRolled;
    setRolled(next);
    const node = findNode(next, key)!;
    const at = texts.tableName(node.tableId);
    const summary = texts.summary(node) || t`nothing`;
    const { total } = node;
    const sentence = total === null ? t`Chose a row of ${at}: ${summary}` : t`Rolled ${total} on ${at}: ${summary}`;
    setAnnounced(({ number }) => ({ number: number + 1, sentence }));
  };
  const actions: RollActions | null = canRoll
    ? {
        rollAgain: (key) => rolled && show(rollAgain(rolled, key, entries), key),
        choose: (key, rowIndex) => rolled && show(chooseRow(rolled, key, rowIndex, entries), key),
      }
    : null;

  return (
    <RollSection aria-label={t`Random table ${name}`}>
      {canRoll && !rolled && (
        <RollControls>
          <RollControl
            variant={ButtonVariant.Primary}
            iconStart={<Dices aria-hidden />}
            onClick={() => show(rollTable(tableId, entries), rootKey)}
          >
            {t`Roll`}
          </RollControl>
          <ChooseRow
            label={t`Choose a row of ${name}`}
            text={t`Choose a row`}
            table={table}
            texts={texts}
            onChoose={(index) => show(chooseRootRow(tableId, index, entries), rootKey)}
          />
        </RollControls>
      )}
      {canRoll && rolled && (
        <ResultBlock>
          <RollResult
            node={rolled}
            name={name}
            entries={entries}
            texts={texts}
            actions={actions}
            rollAgainRef={rollAgainRef}
          />
          {campaignId && (
            <RollControls>
              <HandOver
                campaignId={campaignId}
                targets={targets}
                rolled={rolled}
                entries={entries}
                onHandedOver={onHandedOver}
              />
            </RollControls>
          )}
        </ResultBlock>
      )}
      <VisuallyHidden>
        <span role="status" aria-atomic>
          <span key={announced.number}>{announced.sentence}</span>
        </span>
      </VisuallyHidden>
      <RollTableRows
        name={name}
        table={table}
        drawn={canRoll ? (rolled?.rowIndex ?? null) : null}
        entries={entries}
        texts={texts}
      />
    </RollSection>
  );
}

export type RollTableProps = {
  tableId: string;
  campaignId: string | null;
  // The table as the view shows it, which may be that of another version
  shownTable?: Table;
  targets?: LootTargets;
  isReadOnly?: boolean;
  onHandedOver?: () => void;
};

export function RollTable({
  tableId,
  campaignId,
  shownTable,
  targets = campaignTargets,
  isReadOnly,
  onHandedOver,
}: RollTableProps) {
  const { t } = useLingui();
  const { entries: loaded, hasFailed, retry } = useTableEntries([tableId, ...namedIn(shownTable)], campaignId);

  if (hasFailed) {
    return (
      <Alert
        tone={Tone.Danger}
        title={t`The table could not be loaded`}
        action={
          <RollControl iconStart={<RotateCw aria-hidden />} onClick={retry}>
            {t`Try again`}
          </RollControl>
        }
      />
    );
  }
  if (!loaded) {
    return <Spinner label={t`Loading the table`} />;
  }

  const entry = loaded.get(tableId);
  const entries = entry && shownTable ? new Map(loaded).set(tableId, { ...entry, table: shownTable }) : loaded;
  const table = openTableOf(entries, tableId);

  if (!table) {
    return null;
  }
  const view = (canRoll: boolean) => (
    <RollTableView
      tableId={tableId}
      table={table}
      entries={entries}
      campaignId={campaignId}
      targets={targets}
      canRoll={canRoll}
      onHandedOver={onHandedOver}
    />
  );

  return isReadOnly ? view(false) : <RollPermission campaignId={campaignId}>{view}</RollPermission>;
}
