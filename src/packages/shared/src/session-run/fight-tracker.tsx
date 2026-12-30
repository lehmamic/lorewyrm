import { type ComponentProps, useMemo } from 'react';
import { graphql, useFragment } from 'react-relay';

import { partyLevels } from '../hazards/hazard-row';
import { HazardRules } from '../hazards/hazard-rules';
import { useEncounterHazards } from '../hazards/use-encounter-hazards';
import type { EntryRef } from '../links/entry-ref';
import { LinkKind } from '../links/link-kind';
import type { fightTracker_campaign$key } from './__generated__/fightTracker_campaign.graphql';
import type { fightTracker_encounter$key } from './__generated__/fightTracker_encounter.graphql';
import type { fightTracker_fight$key } from './__generated__/fightTracker_fight.graphql';
import { EndedFight } from './ended-fight';
import { FightHazards } from './fight-hazards';
import { FightLineUp } from './fight-line-up';
import type { Fighter } from './fight-order';
import type { FightRules } from './fight-rules';
import { fightHazards } from './hazard-list';
import { preparedCombatantsOf } from './line-up';
import { LootSection } from './loot-section';
import { RunningFight } from './running-fight';
import { useLineUpSources } from './use-line-up-sources';
import type { FightState } from './use-session-fights';

type FightTrackerProps = {
  sessionId: string;
  campaign: fightTracker_campaign$key;
  encounter: fightTracker_encounter$key;
  fight: fightTracker_fight$key | null;
  state: FightState | null;
  rules: FightRules;
  statblockTypes: readonly string[] | null;
  isLootShown: boolean;
  onShowLoot: (isShown: boolean) => void;
};

export function FightTracker({
  sessionId,
  campaign: campaignRef,
  encounter: encounterRef,
  fight: fightRef,
  state,
  rules,
  statblockTypes,
  isLootShown,
  onShowLoot,
}: FightTrackerProps) {
  const campaign = useFragment(
    graphql`
      fragment fightTracker_campaign on Campaign {
        characters {
          id
          name
          npcArticleId
          companionArticleId
        }
        ...useLineUpSources_campaign
        rulePlugin {
          ...hazardRules_plugin
        }
      }
    `,
    campaignRef,
  );
  const encounter = useFragment(
    graphql`
      fragment fightTracker_encounter on Encounter {
        id
        title
        usesActiveParty
        ...useEncounterHazards_encounter
        combatants {
          id
          name
          side
          quantity
          entryId
          statblockId
          npcId
          loot {
            entryId
            text
            count
            carriers
          }
        }
        party {
          characterId
          name
          level
          status
          takesPart
        }
      }
    `,
    encounterRef,
  );
  const fight = useFragment(
    graphql`
      fragment fightTracker_fight on SessionFight {
        round
        endedAt
        ...useFightLootMarks_fight
      }
    `,
    fightRef,
  );
  const sources = useLineUpSources(campaign, statblockTypes);
  const { rows: hazardRows, change: changeHazards } = useEncounterHazards(encounter);
  const { id, title, usesActiveParty, combatants } = encounter;
  const party = useMemo(() => {
    const sheets = new Map(campaign.characters.map((sheet) => [sheet.id, sheet]));
    return encounter.party
      .filter(({ characterId }) => !sheets.get(characterId)?.npcArticleId)
      .map((character) => ({
        ...character,
        companionArticleId: sheets.get(character.characterId)?.companionArticleId ?? null,
      }));
  }, [campaign.characters, encounter.party]);

  const referenceOf = (fighter: Fighter): EntryRef | null => {
    const source = combatants.find((combatant) => combatant.id === fighter.combatantId) ?? fighter;

    if (source.npcId) {
      return { kind: LinkKind.Article, id: source.npcId };
    }
    if (source.statblockId) {
      return { kind: LinkKind.Statblock, id: source.statblockId };
    }
    if (source.entryId) {
      return { kind: LinkKind.Compendium, id: source.entryId };
    }
    return fighter.characterId ? { kind: LinkKind.Character, id: fighter.characterId } : null;
  };

  const lineUp = (onCancel?: () => void) => (
    <FightLineUp
      sessionId={sessionId}
      encounterId={id}
      title={title}
      party={party}
      hasFixedParty={!usesActiveParty}
      combatants={preparedCombatantsOf(combatants)}
      sources={sources}
      onCancel={onCancel}
      hasHazards={hazardRows.length > 0}
      renderHazards={(chosen) => hazardsOf({ party: partyLevels(chosen), isStarted: false })}
    />
  );

  const hazardsOf = (props: Omit<ComponentProps<typeof FightHazards>, 'campaignId' | 'hazards' | 'hazardRules'>) => {
    const listed = fightHazards(hazardRows, props.isStarted === false ? [] : (state?.fight.fighters ?? []));
    return (
      listed.length > 0 && (
        <HazardRules plugin={campaign.rulePlugin}>
          {(hazardRules) => (
            <FightHazards campaignId={sources.scope.campaignId} hazards={listed} hazardRules={hazardRules} {...props} />
          )}
        </HazardRules>
      )
    );
  };

  if (!fight || !state) {
    return lineUp();
  }
  const loot = (lootId?: string) => (
    <LootSection
      id={lootId}
      sessionId={sessionId}
      campaignId={sources.scope.campaignId}
      encounter={encounter}
      fight={fight}
      state={state}
      isEnded={Boolean(fight.endedAt)}
      rules={rules}
      party={party}
      characters={campaign.characters}
    />
  );

  // The levels the rule system fits the hazards to are those of the characters in the fight
  const levels = partyLevels(
    state.fight.fighters.flatMap(({ characterId }) =>
      characterId === null ? [] : [{ level: encounter.party.find((one) => one.characterId === characterId)?.level }],
    ),
  );

  if (fight.endedAt) {
    return (
      <EndedFight sessionId={sessionId} encounterId={id} round={fight.round} renderLineUp={lineUp}>
        {loot()}
        {hazardsOf({ party: levels })}
      </EndedFight>
    );
  }

  return (
    <RunningFight
      sessionId={sessionId}
      encounter={encounter}
      state={state}
      rules={rules}
      party={party}
      sources={sources}
      referenceOf={referenceOf}
      isLootShown={isLootShown}
      onShowLoot={onShowLoot}
      renderLoot={loot}
      hazards={(controls) =>
        hazardsOf({
          party: levels,
          controls,
          onLevelChange: (hazardId, level) =>
            changeHazards((current) => current.map((row) => (row.id === hazardId ? { ...row, level } : row))),
        })
      }
    />
  );
}
