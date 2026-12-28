import { useCallback, useMemo, useRef, useState } from 'react';
import { fetchQuery, graphql, useFragment, useRelayEnvironment } from 'react-relay';

import { useErrorToast } from '../feedback/use-error-toast';
import { vitalsOf } from '../npcs/npc-vitals-values';
import type {
  useFightLootMarks_fight$data,
  useFightLootMarks_fight$key,
} from './__generated__/useFightLootMarks_fight.graphql';
import type { useFightLootMarksQuery } from './__generated__/useFightLootMarksQuery.graphql';
import { type LootFighter, lootKeyOf, type LootMark, withMarks } from './fight-loot';
import { withVitals } from './fight-order';
import { useMarkSessionFightLootMutation } from './use-mark-session-fight-loot-mutation';
import type { FightState } from './use-session-fights';

const query = graphql`
  query useFightLootMarksQuery($id: ID!) {
    node(id: $id) {
      ... on Session {
        run {
          fights {
            encounterId
            lootMarks {
              fighterId
              entryId
              text
              number
              rolls
              isHandedOut
              characterId
            }
          }
        }
      }
    }
  }
`;

const toMark = (mark: useFightLootMarks_fight$data['lootMarks'][number]): LootMark => ({
  ...mark,
  entryId: mark.entryId ?? null,
  text: mark.text ?? null,
  characterId: mark.characterId ?? null,
});

function toFighter(
  { fighterId, npc, ...fighter }: useFightLootMarks_fight$data['fighters'][number],
  isEnded: boolean,
): LootFighter {
  const own = {
    ...fighter,
    id: fighterId,
    combatantId: fighter.combatantId ?? null,
    characterId: fighter.characterId ?? null,
    npcId: fighter.npcId ?? null,
    maximumHitPoints: fighter.maximumHitPoints ?? null,
  };
  const vitals = own.characterId === null && !isEnded ? npc?.npc?.vitals : null;
  return vitals ? withVitals(own, vitalsOf(vitals)) : own;
}

type FightLootMarksOptions = {
  sessionId: string;
  encounterId: string;
  fight: useFightLootMarks_fight$key;
  write: FightState['write'];
};

export function useFightLootMarks({ sessionId, encounterId, fight: fightRef, write }: FightLootMarksOptions) {
  const environment = useRelayEnvironment();
  const showError = useErrorToast();
  const { execute } = useMarkSessionFightLootMutation();
  const [pending, setPending] = useState<readonly { number: number; marks: readonly LootMark[] }[]>([]);
  const lastNumber = useRef(0);
  const fight = useFragment(
    graphql`
      fragment useFightLootMarks_fight on SessionFight {
        endedAt
        fighters {
          fighterId
          combatantId
          characterId
          npcId
          name
          number
          side
          maximumHitPoints
          statblockMaximumHitPoints
          damage
          isOut
          npc {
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
        removedFighters {
          fighterId
          combatantId
          characterId
          npcId
          name
          number
          side
          maximumHitPoints
          statblockMaximumHitPoints
          damage
          isOut
          npc {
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
        lootMarks {
          fighterId
          entryId
          text
          number
          rolls
          isHandedOut
          characterId
        }
      }
    `,
    fightRef,
  );
  const marks = useMemo(
    () =>
      pending.reduce<readonly LootMark[]>(
        (current, change) => withMarks(current, change.marks),
        fight.lootMarks.map(toMark),
      ),
    [fight.lootMarks, pending],
  );
  // Also who is still saved as a fighter while the removal is on its way
  const known = useMemo(
    () => [...fight.fighters, ...fight.removedFighters].map((fighter) => toFighter(fighter, Boolean(fight.endedAt))),
    [fight.endedAt, fight.fighters, fight.removedFighters],
  );

  const send = useCallback(
    (changed: readonly LootMark[]) => execute({ input: { id: sessionId, encounterId, marks: changed } }),
    [encounterId, execute, sessionId],
  );
  const save = useCallback(
    (changed: readonly LootMark[]) => (changed.length > 0 ? write(() => send(changed)) : Promise.resolve()),
    [send, write],
  );

  const whilePending = useCallback(async (shown: readonly LootMark[], task: () => Promise<unknown>) => {
    const number = ++lastNumber.current;
    setPending((current) => [...current, { number, marks: shown }]);
    try {
      await task();
    } finally {
      setPending((current) => current.filter((change) => change.number !== number));
    }
  }, []);

  const mark = useCallback(
    (changed: readonly LootMark[]) => void whilePending(changed, () => save(changed)).catch(showError),
    [save, showError, whilePending],
  );

  const loadMarks = useCallback(async () => {
    const data = await fetchQuery<useFightLootMarksQuery>(environment, query, { id: sessionId }).toPromise();
    const found = data?.node?.run?.fights.find((candidate) => candidate.encounterId === encounterId);
    return found?.lootMarks.map(toMark) ?? [];
  }, [encounterId, environment, sessionId]);

  // An undo toast outlives the component, whose marks may be outdated by then.
  const changeCurrent = useCallback(
    (update: (current: readonly LootMark[]) => readonly LootMark[]) =>
      write(async () => {
        const changed = update(await loadMarks());
        if (changed.length > 0) {
          await send(changed);
        }
      }),
    [loadMarks, send, write],
  );

  // Another window may have handed some of it out since
  const markOpen = useCallback(
    (changed: readonly LootMark[]) =>
      void whilePending(changed, () =>
        changeCurrent((current) => {
          const handedOut = new Set(current.filter(({ isHandedOut }) => isHandedOut).map(lootKeyOf));
          return changed.filter((mark) => !handedOut.has(lootKeyOf(mark)));
        }),
      ).catch(showError),
    [changeCurrent, showError, whilePending],
  );

  return { marks, known, mark, markOpen, loadMarks, save, whilePending, changeCurrent };
}

export type FightLootMarks = ReturnType<typeof useFightLootMarks>;
