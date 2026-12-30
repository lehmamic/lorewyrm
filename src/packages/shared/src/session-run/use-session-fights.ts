import { useCallback, useMemo } from 'react';
import { fetchQuery, graphql, readInlineData, useFragment, useRelayEnvironment } from 'react-relay';

import { type NpcVitalsValue, vitalsOf } from '../npcs/npc-vitals-values';
import { type NpcVitalsStore, useNpcVitalsStore } from '../npcs/use-npc-vitals';
import { useMutationQueue } from '../relay/use-mutation-queue';
import { useQueuedValues } from '../relay/use-queued-values';
import type { useSessionFights_fight$key } from './__generated__/useSessionFights_fight.graphql';
import type { useSessionFights_session$key } from './__generated__/useSessionFights_session.graphql';
import type { useSessionFightsQuery } from './__generated__/useSessionFightsQuery.graphql';
import { type Fight, withLiveVitals, withVitals } from './fight-order';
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

type LoadedFight = { fight: Fight; vitals: ReadonlyArray<readonly [string, NpcVitalsValue]> };

function toFight(fightRef: useSessionFights_fight$key): LoadedFight {
  const { round, activeFighterId, endedAt, fighters } = readInlineData(
    graphql`
      fragment useSessionFights_fight on SessionFight @inline {
        round
        activeFighterId
        endedAt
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
          statblockMaximumHitPoints
          damage
          temporaryHitPoints
          conditions {
            entryId
            level
          }
          isOut
          hazardId
          npc {
            id
            npc {
              vitals {
                maximumHitPoints
                damage
                temporaryHitPoints
                conditions {
                  entryId
                  level
                }
              }
            }
          }
        }
      }
    `,
    fightRef,
  );

  const vitals: (readonly [string, NpcVitalsValue])[] = [];

  const fight = {
    round,
    activeFighterId: activeFighterId ?? null,
    fighters: fighters.map(({ fighterId, npc, ...fighter }) => {
      const own = {
        ...fighter,
        id: fighterId,
        combatantId: fighter.combatantId ?? null,
        characterId: fighter.characterId ?? null,
        entryId: fighter.entryId ?? null,
        statblockId: fighter.statblockId ?? null,
        npcId: fighter.npcId ?? null,
        hazardId: fighter.hazardId ?? null,
        avatarImageId: fighter.avatarImageId ?? null,
        initiative: fighter.initiative ?? null,
        initiativeBonus: fighter.initiativeBonus ?? null,
        initiativeDice: fighter.initiativeDice ?? null,
        maximumHitPoints: fighter.maximumHitPoints ?? null,
      };
      // An ended fight keeps what its NPCs had then
      const saved = own.characterId === null && !endedAt ? npc?.npc?.vitals : null;
      if (!npc || !saved) {
        return own;
      }
      const live = vitalsOf(saved);
      vitals.push([npc.id, live]);
      return withVitals({ ...own, liveNpcId: npc.id }, live);
    }),
    removedFighterIds: [],
  };

  return { fight, vitals };
}

const emptyFight: Fight = { round: 0, activeFighterId: null, fighters: [], removedFighterIds: [] };

export type ChangeFight = (update: (current: Fight) => Fight) => void;

export type FightState = {
  fight: Fight;
  change: ChangeFight;
  write: (task: () => Promise<unknown>) => Promise<void>;
  isSaving: boolean;
  npcs: NpcVitalsStore;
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
  const loaded = useMemo(
    () => new Map(run?.fights.map((fight) => [fight.encounterId, toFight(fight)] as const)),
    [run],
  );
  const saved = useMemo(() => new Map([...loaded].map(([id, { fight }]) => [id, fight] as const)), [loaded]);
  const savedVitals = useMemo(() => new Map([...loaded.values()].flatMap(({ vitals }) => vitals)), [loaded]);
  const queue = useMutationQueue();
  const npcs = useNpcVitalsStore(savedVitals, queue);
  const save = useCallback(
    (encounterId: string, { round, activeFighterId, fighters, removedFighterIds }: Fight) =>
      execute({
        input: {
          id: sessionId,
          encounterId,
          round,
          activeFighterId,
          fighters: fighters.map((fighter) => {
            const { id, initiative, maximumHitPoints, damage, temporaryHitPoints, conditions, isOut } = fighter;
            const values = fighter.liveNpcId
              ? { maximumHitPoints: null, damage: null, temporaryHitPoints: null, conditions: null }
              : {
                  maximumHitPoints,
                  damage,
                  temporaryHitPoints,
                  conditions: conditions.map(({ entryId, level }) => ({ entryId, level })),
                };
            return { fighterId: id, initiative, ...values, isOut };
          }),
          removedFighterIds,
        },
      }),
    [execute, sessionId],
  );
  const load = useCallback(
    async (encounterId: string) => {
      const data = await fetchQuery<useSessionFightsQuery>(environment, query, { id: sessionId }).toPromise();
      const found = data?.node?.run?.fights.find((fight) => fight.encounterId === encounterId);
      return found ? toFight(found).fight : emptyFight;
    },
    [environment, sessionId],
  );
  const { values, change, write, isSaving } = useQueuedValues(saved, save, load, {
    loadsBeforeChange: true,
    queue,
  });
  const shown = useMemo(
    () => new Map([...values].map(([id, fight]) => [id, withLiveVitals(fight, npcs.valueOf)] as const)),
    [npcs.valueOf, values],
  );
  const fightOf = useCallback(
    (encounterId: string): FightState | null => {
      const fight = shown.get(encounterId);
      return fight
        ? {
            fight,
            npcs,
            // What an NPC takes counts for the turns before it is saved
            change: (update) => change(encounterId, (current) => update(withLiveVitals(current, npcs.pendingOf))),
            write: (task) => write(encounterId, task),
            isSaving: isSaving(encounterId),
          }
        : null;
    },
    [change, isSaving, npcs, shown, write],
  );

  return { fightOf };
}
