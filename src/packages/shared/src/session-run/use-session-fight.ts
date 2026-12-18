import { useCallback, useMemo } from 'react';
import { fetchQuery, graphql, readInlineData, useRelayEnvironment } from 'react-relay';

import { useQueuedValue } from '../relay/use-queued-value';
import type { useSessionFight_fight$key } from './__generated__/useSessionFight_fight.graphql';
import type { useSessionFightQuery } from './__generated__/useSessionFightQuery.graphql';
import type { Fight } from './fight-order';
import { useChangeSessionFightMutation } from './use-change-session-fight-mutation';

const query = graphql`
  query useSessionFightQuery($id: ID!) {
    node(id: $id) {
      ... on Session {
        run {
          fights {
            encounterId
            ...useSessionFight_fight
          }
        }
      }
    }
  }
`;

function toFight(fightRef: useSessionFight_fight$key): Fight {
  const { round, activeFighterId, fighters } = readInlineData(
    graphql`
      fragment useSessionFight_fight on SessionFight @inline {
        round
        activeFighterId
        fighters {
          fighterId
          combatantId
          characterId
          name
          number
          side
          groupKey
          initiative
          initiativeBonus
          maximumHitPoints
          damage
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
      initiative: fighter.initiative ?? null,
      initiativeBonus: fighter.initiativeBonus ?? null,
      maximumHitPoints: fighter.maximumHitPoints ?? null,
    })),
  };
}

const emptyFight: Fight = { round: 0, activeFighterId: null, fighters: [] };

export function useSessionFight(sessionId: string, encounterId: string, fightRef: useSessionFight_fight$key) {
  const environment = useRelayEnvironment();
  const { execute } = useChangeSessionFightMutation();
  const saved = useMemo(() => toFight(fightRef), [fightRef]);
  const save = useCallback(
    ({ round, activeFighterId, fighters }: Fight) =>
      execute({
        input: {
          id: sessionId,
          encounterId,
          round,
          activeFighterId,
          fighters: fighters.map(({ id, initiative, maximumHitPoints, damage, conditions, isOut }) => ({
            fighterId: id,
            initiative,
            maximumHitPoints,
            damage,
            conditions: conditions.map(({ entryId, level }) => ({ entryId, level })),
            isOut,
          })),
        },
      }),
    [encounterId, execute, sessionId],
  );
  const load = useCallback(async () => {
    const data = await fetchQuery<useSessionFightQuery>(environment, query, { id: sessionId }).toPromise();
    const found = data?.node?.run?.fights.find((fight) => fight.encounterId === encounterId);
    return found ? toFight(found) : emptyFight;
  }, [encounterId, environment, sessionId]);
  const { value: fight, change, isSaving } = useQueuedValue(saved, save, load);

  return { fight, change, isSaving };
}
