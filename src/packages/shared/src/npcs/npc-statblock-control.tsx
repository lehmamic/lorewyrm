import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';
import { graphql } from 'react-relay';
import { Link } from 'react-router';

import { Text, TextColor } from '@lorewyrm/design-system';

import { CompendiumEntryLink } from '../compendium/compendium-entry-link';
import { useEntryNames } from '../compendium/use-entry-names';
import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import { campaignStatblocksPath, characterPath } from '../routing/app-path';
import { RulesBoundary } from '../rule-engine/rules-boundary';
import { StatblockSourceKind } from '../statblocks/statblock-source';
import type { npcStatblockControlQuery } from './__generated__/npcStatblockControlQuery.graphql';
import { NpcCharacterStart } from './npc-character-start';
import { type NpcStatblockChoice, statblockInputOf } from './npc-draft';
import { NpcStatblockField } from './npc-statblock-field';
import type { NpcVitalsValue } from './npc-vitals-values';
import { picksOf, type SavedPick, savedPicksOf } from './statblock-picks';
import { useNpcStatblockName } from './use-npc-statblock-name';
import { useNpcVitalsStore } from './use-npc-vitals';
import { useSetNpcStatblockMutation } from './use-set-npc-statblock-mutation';

export type NpcStatblockControlProps = {
  campaignId: string;
  articleId: string;
  value: NpcStatblockChoice | null;
  picks: readonly SavedPick[];
  maximumHitPoints: number | null;
};

const noStatblocks: readonly { id: string; name: string }[] = [];
const noSavedVitals: ReadonlyMap<string, NpcVitalsValue> = new Map();

function StatblockLink({ campaignId, choice, name }: { campaignId: string; choice: NpcStatblockChoice; name: string }) {
  switch (choice.kind) {
    case StatblockSourceKind.Entry:
      return <CompendiumEntryLink entryId={choice.id}>{name}</CompendiumEntryLink>;
    case StatblockSourceKind.Character:
      return <Link to={characterPath(campaignId, choice.id)}>{name}</Link>;
    default:
      return <Link to={campaignStatblocksPath(campaignId, choice.id)}>{name}</Link>;
  }
}

export function NpcStatblockControl({
  campaignId,
  articleId,
  value,
  picks,
  maximumHitPoints,
}: NpcStatblockControlProps) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const { execute, isProcessing } = useSetNpcStatblockMutation();
  const vitals = useNpcVitalsStore(noSavedVitals);
  const entryIds = useMemo(() => (value?.kind === StatblockSourceKind.Entry ? [value.id] : []), [value]);
  const names = useEntryNames(entryIds, campaignId);
  const { campaign } = useRevisitedQuery<npcStatblockControlQuery>(
    graphql`
      query npcStatblockControlQuery($id: ID!) {
        campaign(id: $id) {
          id
          ruleSystem {
            id
          }
          rulePlugin {
            ...rulesBoundary_plugin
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
  const name = useNpcStatblockName(value, campaign?.statblocks ?? noStatblocks, names);

  if (!campaign) {
    return null;
  }

  const save = (statblock: NpcStatblockChoice | null, choices?: readonly SavedPick[]) => {
    const input = statblockInputOf(statblock);
    return execute({
      id: articleId,
      statblock:
        input && (choices ? { ...input, choices: savedPicksOf(picksOf(choices)), dropsUnofferedChoices: true } : input),
    });
  };

  const change = async (next: NpcStatblockChoice | null) => {
    if (next?.kind === value?.kind && next?.id === value?.id) {
      return;
    }

    try {
      await save(next);
      showUndo({
        title: next ? t`Stat block changed` : t`Stat block removed`,
        onUndo: () =>
          void save(value, picks)
            .then(() => {
              // Another stat block let the maximum lapse
              if (maximumHitPoints !== null) {
                vitals.change(articleId, (current) => ({
                  ...current,
                  maximumHitPoints,
                  damage: Math.min(current.damage, maximumHitPoints),
                }));
              }
            })
            .catch(showError),
      });
    } catch (error) {
      showError(error);
    }
  };

  return (
    <RulesBoundary plugin={campaign.rulePlugin} needsClientUpdate={campaign.rulePluginNeedsClientUpdate}>
      {({ pack }) => (
        <>
          {pack.statblock ? (
            <NpcStatblockField
              scope={{ campaignId, systemId: campaign.ruleSystem.id, types: pack.statblock.entryTypes }}
              statblocks={campaign.statblocks}
              value={value}
              name={name}
              link={value && <StatblockLink campaignId={campaignId} choice={value} name={name} />}
              isDisabled={isProcessing}
              hasChoices={picks.length > 0}
              onChange={(next) => void change(next)}
            />
          ) : (
            <Text color={TextColor.Muted}>{t`The rule system of this campaign has no stat blocks yet`}</Text>
          )}
          {!value && <NpcCharacterStart campaignId={campaignId} articleId={articleId} pack={pack} />}
        </>
      )}
    </RulesBoundary>
  );
}
