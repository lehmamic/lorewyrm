import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';
import { graphql } from 'react-relay';

import { CharacterStatus } from '../characters/character-status';
import { useAddToInventory } from '../characters/use-add-to-inventory';
import { useCharacterLabels } from '../characters/use-character-labels';
import { useEncounterQueue } from '../encounters/encounter-queue';
import { useLocale } from '../i18n/locale-provider';
import { useMutationQueue } from '../relay/use-mutation-queue';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import { useRulePack } from '../rule-engine/use-rule-pack';
import { useCharacterQueue } from '../session-run/character-queue';
import { hasInventoryWidget } from '../session-run/fight-rules';
import type { campaignLootTargetsQuery } from './__generated__/campaignLootTargetsQuery.graphql';
import { lootItemsOfHanded } from './loot-changes';
import type { LootTarget, LootTargetGroup } from './loot-target';
import { useChangeCombatantLootMutation } from './use-change-combatant-loot-mutation';
import { useChangeNpcLootMutation } from './use-change-npc-loot-mutation';

const lootInputOf = (items: ReturnType<typeof lootItemsOfHanded>) =>
  items.map(({ entryId, text, count, carriers }) => ({ entryId, text, count, carriers }));

type CampaignLootTargetsProps = {
  campaignId: string;
  preferredEncounterIds?: readonly string[];
  children: (groups: readonly LootTargetGroup[]) => ReactNode;
};

export function CampaignLootTargets({ campaignId, preferredEncounterIds = [], children }: CampaignLootTargetsProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { characterName } = useCharacterLabels();
  const combatantLoot = useChangeCombatantLootMutation();
  const npcLoot = useChangeNpcLootMutation();
  const addToInventory = useAddToInventory();
  const encounterQueue = useEncounterQueue();
  const ownQueue = useMutationQueue();
  const { enqueue } = useCharacterQueue() ?? ownQueue;
  const { campaign } = useRevisitedQuery<campaignLootTargetsQuery>(
    graphql`
      query campaignLootTargetsQuery($id: ID!) {
        campaign(id: $id) {
          id
          rulePlugin {
            ...useRulePack_plugin
          }
          encounters {
            id
            title
            combatants {
              id
              name
            }
          }
          npcs {
            articleId
            name
          }
          characters {
            id
            name
            status
            npcArticleId
          }
        }
      }
    `,
    { id: campaignId },
  );
  const pack = useRulePack(campaign?.rulePlugin);

  const combatantTarget = (encounterId: string, combatantId: string, name: string): LootTarget => ({
    id: combatantId,
    name,
    add: async (items) => {
      const loot = lootInputOf(lootItemsOfHanded(items, 1));
      const input = { id: encounterId, combatantId };
      await encounterQueue.enqueue(() => combatantLoot.execute({ input: { ...input, add: loot }, locale }));
      return () => encounterQueue.enqueue(() => combatantLoot.execute({ input: { ...input, remove: loot }, locale }));
    },
  });
  const npcTarget = (articleId: string, name: string): LootTarget => ({
    id: articleId,
    name,
    add: async (items) => {
      const loot = lootInputOf(lootItemsOfHanded(items, null));
      await npcLoot.execute({ input: { id: articleId, add: loot } });
      return () => npcLoot.execute({ input: { id: articleId, remove: loot } });
    },
  });
  const characterTarget = (id: string, name: string): LootTarget => ({
    id,
    name,
    add: async (items) => {
      const additions = items.map(({ entryId, text, count }) =>
        entryId ? { entry: entryId, quantity: count } : { name: text!, quantity: count },
      );
      let takeBack: () => Promise<void> = () => Promise.resolve();
      await enqueue(async () => {
        takeBack = await addToInventory({ id, name }, additions);
      });
      return () => enqueue(takeBack);
    },
  });

  const rank = (id: string) => (preferredEncounterIds.includes(id) ? 0 : 1);
  const encounters = (campaign?.encounters ?? []).toSorted((left, right) => rank(left.id) - rank(right.id));

  return children([
    {
      label: t`Encounters`,
      targets: encounters.flatMap(({ id, title, combatants }) =>
        combatants.map((combatant) => combatantTarget(id, combatant.id, `${combatant.name} \u00b7 ${title}`)),
      ),
    },
    {
      label: t`NPCs`,
      targets: (campaign?.npcs ?? []).map(({ articleId, name }) => npcTarget(articleId, name)),
    },
    {
      label: t`Characters`,
      targets:
        pack && hasInventoryWidget(pack)
          ? (campaign?.characters ?? [])
              .filter(({ status, npcArticleId }) => status === CharacterStatus.Active && !npcArticleId)
              .map(({ id, name }) => characterTarget(id, characterName(name)))
          : [],
    },
  ]);
}
