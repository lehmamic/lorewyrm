import { useCallback, useMemo } from 'react';
import { fetchQuery, graphql, readInlineData, useFragment, useRelayEnvironment } from 'react-relay';

import { useQueuedValues } from '../relay/use-queued-values';
import type { useSessionFights_fight$key } from './__generated__/useSessionFights_fight.graphql';
import type { useSessionFights_session$key } from './__generated__/useSessionFights_session.graphql';
import type { useSessionFightsQuery } from './__generated__/useSessionFightsQuery.graphql';
import type { Fight } from './fight-order';
import { useChangeSessionFightMutation } from './use-change-session-fight-mutation';

const query = graphql`
  query useSessionFightsQuery($id: ID!) {
    node(id: $id) {
      ... on Session {
        run {
          fights {
            encounterId
            ...useSessionFights_fight
          }
        }
      }
    }
  }
`;

function toFight(fightRef: useSessionFights_fight$key): Fight {
  const { round, activeFighterId, fighters } = readInlineData(
    graphql`
      fragment useSessionFights_fight on SessionFight @inline {
        round
        activeFighterId
        fighters {
          fighterId
          combatantId
          characterId
          entryId
          statblockId
          npcId
          avatarImageId
          name
          number
          side
          groupKey
          initiative
          initiativeBonus
          initiativeDice
          maximumHitPoints
          damage
          temporaryHitPoints
          conditions {
            entryId
            level
          }
          isOut
        }
      }
    `,
    fightRef,
  );

  return {
    round,
    activeFighterId: activeFighterId ?? null,
    fighters: fighters.map(({ fighterId, ...fighter }) => ({
      ...fighter,
      id: fighterId,
      combatantId: fighter.combatantId ?? null,
      characterId: fighter.characterId ?? null,
      entryId: fighter.entryId ?? null,
      statblockId: fighter.statblockId ?? null,
      npcId: fighter.npcId ?? null,
      avatarImageId: fighter.avatarImageId ?? null,
      initiative: fighter.initiative ?? null,
      initiativeBonus: fighter.initiativeBonus ?? null,
      initiativeDice: fighter.initiativeDice ?? null,
      maximumHitPoints: fighter.maximumHitPoints ?? null,
    })),
    removedFighterIds: [],
  };
}

const emptyFight: Fight = { round: 0, activeFighterId: null, fighters: [], removedFighterIds: [] };

export type ChangeFight = (update: (current: Fight) => Fight) => void;

export type FightState = {
  fight: Fight;
  change: ChangeFight;
  write: (task: () => Promise<unknown>) => Promise<void>;
  isSaving: boolean;
};

export type SessionFights = { fightOf: (encounterId: string) => FightState | null };

export function useSessionFights(sessionRef: useSessionFights_session$key): SessionFights {
  const environment = useRelayEnvironment();
  const { execute } = useChangeSessionFightMutation();
  const { id: sessionId, run } = useFragment(
    graphql`
      fragment useSessionFights_session on Session {
        id
        run {
          fights {
            encounterId
            ...useSessionFights_fight
          }
        }
      }
    `,
    sessionRef,
  );
  const saved = useMemo(() => new Map(run?.fights.map((fight) => [fight.encounterId, toFight(fight)] as const)), [run]);
  const save = useCallback(
    (encounterId: string, { round, activeFighterId, fighters, removedFighterIds }: Fight) =>
      execute({
        input: {
          id: sessionId,
          encounterId,
          round,
          activeFighterId,
          fighters: fighters.map(
            ({ id, initiative, maximumHitPoints, damage, temporaryHitPoints, conditions, isOut }) => ({
              fighterId: id,
              initiative,
              maximumHitPoints,
              damage,
              temporaryHitPoints,
              conditions: conditions.map(({ entryId, level }) => ({ entryId, level })),
              isOut,
            }),
          ),
          removedFighterIds,
        },
      }),
    [execute, sessionId],
  );
  const load = useCallback(
    async (encounterId: string) => {
      const data = await fetchQuery<useSessionFightsQuery>(environment, query, { id: sessionId }).toPromise();
      const found = data?.node?.run?.fights.find((fight) => fight.encounterId === encounterId);
      return found ? toFight(found) : emptyFight;
    },
    [environment, sessionId],
  );
  const { values, change, write, isSaving } = useQueuedValues(saved, save, load, { loadsBeforeChange: true });
  const fightOf = useCallback(
    (encounterId: string): FightState | null => {
      const fight = values.get(encounterId);
      return fight
        ? {
            fight,
            change: (update) => change(encounterId, update),
            write: (task) => write(encounterId, task),
            isSaving: isSaving(encounterId),
          }
        : null;
    },
    [change, isSaving, values, write],
  );

  return { fightOf };
}
