import { useLingui } from '@lingui/react/macro';
import { useEffect, useMemo, useRef, useState } from 'react';
import { graphql } from 'react-relay';

import { Alert, dismissToast, Heading, HeadingSize, Spinner, Text, TextColor, Tone } from '@lorewyrm/design-system';

import { useEntryNames } from '../compendium/use-entry-names';
import { LootEditor } from '../loot/loot-editor';
import { labelledLoot } from '../loot/loot-item';
import { QueryBoundary } from '../relay/query-boundary';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import { lootItemsOfHanded, withoutLoot } from '../roll-tables/loot-changes';
import type { LootTarget } from '../roll-tables/loot-target';
import { RollControls } from '../roll-tables/roll-table.styled';
import { RollTableButton } from '../roll-tables/roll-table-button';
import { RulesBoundary } from '../rule-engine/rules-boundary';
import { useRules } from '../rule-engine/use-rules';
import type { npcRulesFieldsQuery } from './__generated__/npcRulesFieldsQuery.graphql';
import { NpcSection } from './npc.styled';
import { entryIdsOf, type NpcDraft } from './npc-draft';
import { NpcStatblockField } from './npc-statblock-field';
import { useNpcStatblockName } from './use-npc-statblock-name';

const everyType: readonly string[] = [];
const noStatblocks: readonly { id: string; name: string }[] = [];

export type NpcRulesFieldsProps = {
  campaignId: string;
  draft: NpcDraft;
  chosenEntryId: string | null;
  isCompanion: boolean;
  onChange: (patch: Partial<NpcDraft>) => void;
};

function LoadedFields({ campaignId, draft, chosenEntryId, isCompanion, onChange }: NpcRulesFieldsProps) {
  const { t } = useLingui();
  const [savedEntryIds] = useState(() => entryIdsOf(draft));
  const names = useEntryNames(savedEntryIds, campaignId);
  const { campaign } = useRevisitedQuery<npcRulesFieldsQuery>(
    graphql`
      query npcRulesFieldsQuery($id: ID!) {
        campaign(id: $id) {
          id
          ruleSystem {
            id
          }
          rulePlugin {
            ...rulesBoundary_plugin
            ...useRules_plugin
          }
          rulePluginNeedsClientUpdate
          statblocks {
            id
            name
          }
        }
      }
    `,
    { id: campaignId },
  );
  const { pack } = useRules(campaign?.rulePlugin);
  const statblockName = useNpcStatblockName(draft.statblock, campaign?.statblocks ?? noStatblocks, names);
  const systemId = campaign?.ruleSystem.id ?? '';
  const lootScope = useMemo(
    () => ({ campaignId, systemId, types: pack?.loot?.entryTypes ?? everyType }),
    [campaignId, pack, systemId],
  );
  const statblockScope = useMemo(
    () => ({ campaignId, systemId, types: pack?.statblock?.entryTypes ?? everyType }),
    [campaignId, pack, systemId],
  );

  // An undo comes later, when the draft may have changed.
  const latestLoot = useRef(draft.loot);
  useEffect(() => {
    latestLoot.current = draft.loot;
  }, [draft.loot]);
  const changeLoot = (to: (current: NpcDraft['loot']) => NpcDraft['loot']) => {
    latestLoot.current = to(latestLoot.current);
    onChange({ loot: latestLoot.current });
  };
  // Why: once the form is closed, an undo would only change a draft that is gone.
  const undoToastId = useRef<string | null>(null);
  useEffect(
    () => () => {
      if (undoToastId.current) {
        dismissToast(undoToastId.current);
      }
    },
    [],
  );
  const rollTarget: LootTarget = {
    id: 'npc-draft',
    onUndoShown: (toastId) => {
      undoToastId.current = toastId;
    },
    name: t`This NPC`,
    add: (items) => {
      const added = lootItemsOfHanded(items, null);
      changeLoot((current) => [...current, ...added]);
      return Promise.resolve(() => Promise.resolve(changeLoot((current) => withoutLoot(current, added))));
    },
  };

  if (!campaign) {
    return null;
  }

  const { statblock, loot } = draft;

  return (
    <>
      {!isCompanion && (
        <NpcSection>
          <Heading level={3} size={HeadingSize.Small}>
            {t`Stat block`}
          </Heading>
          <RulesBoundary plugin={campaign.rulePlugin} needsClientUpdate={campaign.rulePluginNeedsClientUpdate}>
            {(rules) =>
              rules.pack.statblock ? (
                <NpcStatblockField
                  scope={statblockScope}
                  statblocks={campaign.statblocks}
                  value={statblock}
                  name={statblockName}
                  hasChoices={chosenEntryId !== null && statblock?.id === chosenEntryId}
                  onChange={(next) => onChange({ statblock: next })}
                />
              ) : (
                <Text color={TextColor.Muted}>{t`The rule system of this campaign has no stat blocks yet`}</Text>
              )
            }
          </RulesBoundary>
        </NpcSection>
      )}
      <NpcSection>
        <Heading level={3} size={HeadingSize.Small}>
          {t`Loot`}
        </Heading>
        <LootEditor
          scope={lootScope}
          items={loot.map((item) => labelledLoot(item, names))}
          onChange={(next) => onChange({ loot: next })}
        />
        <RollControls>
          <RollTableButton
            commandId="npc.rollTable"
            campaignId={campaignId}
            systemId={systemId}
            targets={{ kind: 'direct', target: rollTarget }}
          />
        </RollControls>
      </NpcSection>
    </>
  );
}

export function NpcRulesFields(props: NpcRulesFieldsProps) {
  const { t } = useLingui();

  return (
    <QueryBoundary
      fallback={<Spinner label={t`Loading the rule system`} />}
      errorFallback={
        <Alert
          tone={Tone.Danger}
          title={t`Stat block and loot could not be loaded`}
          description={t`They stay as they are when you save.`}
        />
      }
    >
      <LoadedFields {...props} />
    </QueryBoundary>
  );
}
