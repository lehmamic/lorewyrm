import { useLingui } from '@lingui/react/macro';
import { useCallback, useMemo, useRef } from 'react';
import { fetchQuery, graphql, useFragment, useRelayEnvironment } from 'react-relay';

import { Heading, HeadingSize, Text, TextColor } from '@lorewyrm/design-system';

import { useLoadedEntryNames } from '../compendium/use-loaded-entry-names';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useLocale } from '../i18n/locale-provider';
import { labelledLoot } from '../loot/loot-item';
import { useQueuedValue } from '../relay/use-queued-value';
import { lootItemsOfHanded, withoutLoot } from '../roll-tables/loot-changes';
import type { LootTarget, LootTargets } from '../roll-tables/loot-target';
import { RollControls } from '../roll-tables/roll-table.styled';
import { RollTableButton } from '../roll-tables/roll-table-button';
import { RulesBoundary } from '../rule-engine/rules-boundary';
import { useRulePack } from '../rule-engine/use-rule-pack';
import type { encounterCombatants_campaign$key } from './__generated__/encounterCombatants_campaign.graphql';
import type { encounterCombatants_encounter$key } from './__generated__/encounterCombatants_encounter.graphql';
import type { encounterCombatantsQuery } from './__generated__/encounterCombatantsQuery.graphql';
import { AddCombatant } from './add-combatant';
import { CombatantItem } from './combatant-item';
import { CombatantItems } from './combatant-item.styled';
import { combatantInputOf, type CombatantRow, combatantRowsOf, newCombatantRow, withStableKeys } from './combatant-row';
import { EncounterHint, EncounterSection } from './encounter-builder.styled';
import { useEncounterQueue } from './encounter-queue';
import { useChangeEncounterCombatantsMutation } from './use-change-encounter-combatants-mutation';

const everyType: readonly string[] = [];

const query = graphql`
  query encounterCombatantsQuery($id: ID!) {
    encounter(id: $id) {
      combatants {
        id
        name
        entryId
        statblockId
        npcId
        side
        quantity
        loot {
          entryId
          text
          count
          carriers
        }
      }
    }
  }
`;

export type EncounterCombatantsProps = {
  encounter: encounterCombatants_encounter$key;
  campaign: encounterCombatants_campaign$key;
  npcs: readonly { readonly id: string; readonly name: string }[];
};

export function EncounterCombatants({ encounter: encounterRef, campaign, npcs }: EncounterCombatantsProps) {
  const { locale } = useLocale();
  const environment = useRelayEnvironment();
  const { execute } = useChangeEncounterCombatantsMutation();
  const { id, combatants } = useFragment(
    graphql`
      fragment encounterCombatants_encounter on Encounter {
        id
        combatants {
          id
          name
          entryId
          statblockId
          npcId
          side
          quantity
          loot {
            entryId
            text
            count
            carriers
          }
        }
      }
    `,
    encounterRef,
  );
  const saved = useMemo(() => combatantRowsOf(combatants), [combatants]);
  const save = useCallback(
    (rows: readonly CombatantRow[]) => execute({ input: { id, combatants: rows.map(combatantInputOf) }, locale }),
    [execute, id, locale],
  );
  const load = useCallback(async () => {
    const data = await fetchQuery<encounterCombatantsQuery>(environment, query, { id }).toPromise();
    return combatantRowsOf(data?.encounter?.combatants ?? []);
  }, [environment, id]);
  const { value: rows, change } = useQueuedValue<readonly CombatantRow[]>(saved, save, load, {
    loadsBeforeChange: true,
    queue: useEncounterQueue(),
  });

  return <EncounterCombatantsFields campaign={campaign} npcs={npcs} rows={rows} change={change} />;
}

type EncounterCombatantsFieldsProps = Omit<EncounterCombatantsProps, 'encounter'> & {
  rows: readonly CombatantRow[];
  change: (update: (current: readonly CombatantRow[]) => readonly CombatantRow[]) => void;
};

export function EncounterCombatantsFields({
  campaign: campaignRef,
  npcs,
  rows,
  change,
}: EncounterCombatantsFieldsProps) {
  const { t } = useLingui();
  const showUndo = useUndoToast();
  const addRef = useRef<HTMLButtonElement>(null);
  const campaign = useFragment(
    graphql`
      fragment encounterCombatants_campaign on Campaign {
        id
        ruleSystem {
          id
        }
        rulePlugin {
          ...rulesBoundary_plugin
          ...useRulePack_plugin
        }
        rulePluginNeedsClientUpdate
        statblocks {
          id
          name
        }
      }
    `,
    campaignRef,
  );
  const pack = useRulePack(campaign.rulePlugin);
  const scope = { campaignId: campaign.id, systemId: campaign.ruleSystem.id };
  const lootScope = { ...scope, types: pack?.loot?.entryTypes ?? everyType };

  const { names, remember } = useLoadedEntryNames(
    rows.flatMap(({ loot }) => loot.flatMap(({ entryId }) => entryId ?? [])),
    campaign.id,
  );
  const named = (row: CombatantRow): CombatantRow => ({
    ...row,
    loot: row.loot.map((item) => labelledLoot(item, names)),
  });

  const update = (index: number, patch: Partial<CombatantRow>) => {
    remember(
      (patch.loot ?? []).flatMap(({ entryId, name, rarity }) =>
        entryId && name && rarity !== undefined ? [{ id: entryId, name, rarity }] : [],
      ),
    );
    change((current) => current.map((row, position) => (position === index ? { ...row, ...patch } : row)));
  };

  // A new row has no id yet, so its place among the rows of its source tells it apart.
  const changeLootOf = (
    rowKey: string,
    rowId: string | null,
    to: (loot: CombatantRow['loot']) => CombatantRow['loot'],
  ) =>
    change((current) =>
      withStableKeys(current).map(({ key, row }) =>
        (rowId === null ? key === rowKey : row.id === rowId) ? { ...row, loot: to(row.loot) } : row,
      ),
    );
  const combatantTarget = ({ key, row }: { key: string; row: CombatantRow }): LootTarget => ({
    id: key,
    name: row.name,
    add: (items) => {
      const added = lootItemsOfHanded(items, 1);
      changeLootOf(key, row.id, (loot) => [...loot, ...added]);
      return Promise.resolve(() => Promise.resolve(changeLootOf(key, row.id, (loot) => withoutLoot(loot, added))));
    },
  });
  const rollTargets = (): LootTargets => ({
    kind: 'groups',
    groups: [{ label: t`Opponents and allies`, targets: withStableKeys(rows).map(combatantTarget) }],
  });

  const remove = (index: number, removed: CombatantRow) => {
    change((current) => current.filter((_, position) => position !== index));
    addRef.current?.focus();
    showUndo({
      title: t`Removed ${removed.name}`,
      onUndo: () =>
        change((current) =>
          removed.npcId && current.some(({ npcId }) => npcId === removed.npcId)
            ? current
            : [...current.slice(0, index), removed, ...current.slice(index)],
        ),
    });
  };

  return (
    <EncounterSection aria-labelledby="combatants-heading">
      <Heading level={3} size={HeadingSize.Small} id="combatants-heading">
        {t`Opponents and allies`}
      </Heading>
      {rows.length > 0 ? (
        <CombatantItems aria-labelledby="combatants-heading">
          {withStableKeys(rows).map(({ key, row }, index) => (
            <CombatantItem
              key={key}
              campaignId={campaign.id}
              row={named(row)}
              lootScope={lootScope}
              onChange={(patch) => update(index, patch)}
              onRemove={() => remove(index, row)}
            />
          ))}
        </CombatantItems>
      ) : (
        <EncounterHint>{t`Nobody here yet. Add monsters, own stat blocks or NPCs.`}</EncounterHint>
      )}
      <RulesBoundary plugin={campaign.rulePlugin} needsClientUpdate={campaign.rulePluginNeedsClientUpdate}>
        {(rules) =>
          rules.pack.statblock ? (
            <AddCombatant
              scope={{ ...scope, types: rules.pack.statblock.entryTypes }}
              statblocks={campaign.statblocks}
              npcs={npcs.filter((npc) => !rows.some(({ npcId }) => npcId === npc.id))}
              toggleRef={addRef}
              onAdd={(source) => change((current) => [...current, newCombatantRow(source)])}
            />
          ) : (
            <Text color={TextColor.Muted}>{t`The rule system of this campaign has no stat blocks yet`}</Text>
          )
        }
      </RulesBoundary>
      <RollControls>
        <RollTableButton
          commandId="encounter.rollTable"
          campaignId={campaign.id}
          systemId={campaign.ruleSystem.id}
          targets={rollTargets()}
        />
      </RollControls>
    </EncounterSection>
  );
}
