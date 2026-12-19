import { useLingui } from '@lingui/react/macro';
import { useMemo, useState } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { Alert, Heading, HeadingSize, Spinner, Text, TextColor, Tone } from '@dm-tool/design-system';

import { useEntryNames } from '../compendium/use-entry-names';
import { LootEditor } from '../loot/loot-editor';
import { QueryBoundary } from '../relay/query-boundary';
import { RulesBoundary } from '../rule-engine/rules-boundary';
import { useRules } from '../rule-engine/use-rules';
import { StatblockSourceKind } from '../statblocks/statblock-source';
import type { npcRulesFieldsQuery } from './__generated__/npcRulesFieldsQuery.graphql';
import { NpcSection } from './npc.styled';
import { entryIdsOf, type NpcDraft } from './npc-draft';
import { NpcStatblockField } from './npc-statblock-field';

const everyType: readonly string[] = [];

export type NpcRulesFieldsProps = {
  campaignId: string;
  draft: NpcDraft;
  onChange: (patch: Partial<NpcDraft>) => void;
};

function LoadedFields({ campaignId, draft, onChange }: NpcRulesFieldsProps) {
  const { t } = useLingui();
  const [savedEntryIds] = useState(() => entryIdsOf(draft));
  const names = useEntryNames(savedEntryIds, campaignId);
  const { campaign } = useLazyLoadQuery<npcRulesFieldsQuery>(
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
          statblocks {
            id
            name
          }
        }
      }
    `,
    { id: campaignId },
    { fetchPolicy: 'store-and-network' },
  );
  const { pack } = useRules(campaign?.rulePlugin);
  const systemId = campaign?.ruleSystem.id ?? '';
  const lootScope = useMemo(
    () => ({ campaignId, systemId, types: pack?.loot?.entryTypes ?? everyType }),
    [campaignId, pack, systemId],
  );
  const statblockScope = useMemo(
    () => ({ campaignId, systemId, types: pack?.statblock?.entryTypes ?? everyType }),
    [campaignId, pack, systemId],
  );

  if (!campaign) {
    return null;
  }

  const { statblock, loot } = draft;
  const nameOf = () => {
    if (!statblock) {
      return '';
    }
    if (statblock.kind === StatblockSourceKind.Character) {
      return statblock.name ?? t`Character sheet`;
    }
    const known =
      statblock.kind === StatblockSourceKind.Statblock
        ? campaign.statblocks.find(({ id }) => id === statblock.id)?.name
        : names.get(statblock.id);
    return statblock.name ?? known ?? t`Stat block that no longer exists`;
  };

  return (
    <>
      <NpcSection>
        <Heading level={3} size={HeadingSize.Small}>
          {t`Stat block`}
        </Heading>
        <RulesBoundary plugin={campaign.rulePlugin}>
          {(rules) =>
            rules.pack.statblock ? (
              <NpcStatblockField
                scope={statblockScope}
                statblocks={campaign.statblocks}
                value={statblock}
                name={nameOf()}
                onChange={(next) => onChange({ statblock: next })}
              />
            ) : (
              <Text color={TextColor.Muted}>{t`The rule system of this campaign has no stat blocks yet`}</Text>
            )
          }
        </RulesBoundary>
      </NpcSection>
      <NpcSection>
        <Heading level={3} size={HeadingSize.Small}>
          {t`Loot`}
        </Heading>
        <LootEditor
          scope={lootScope}
          items={loot.map((item) =>
            item.entryId ? { ...item, name: item.name ?? names.get(item.entryId) ?? null } : item,
          )}
          onChange={(next) => onChange({ loot: next })}
        />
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
