import { useLingui } from '@lingui/react/macro';
import { Flag, Swords } from 'lucide-react';
import { graphql, useFragment } from 'react-relay';

import { Button, ButtonVariant, EmptyState } from '@lorewyrm/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { useLocale } from '../i18n/locale-provider';
import type { EntryRef } from '../links/entry-ref';
import { LinkKind } from '../links/link-kind';
import type { fightTracker_encounter$key } from './__generated__/fightTracker_encounter.graphql';
import type { fightTracker_fight$key } from './__generated__/fightTracker_fight.graphql';
import { FightActions } from './fight.styled';
import type { Fighter } from './fight-order';
import type { FightRules } from './fight-rules';
import { hasNewCombatants } from './new-combatants';
import { RunningFight } from './running-fight';
import { useReopenSessionFightMutation } from './use-reopen-session-fight-mutation';
import type { FightState } from './use-session-fights';
import { useStartSessionFightMutation } from './use-start-session-fight-mutation';

type FightTrackerProps = {
  sessionId: string;
  encounter: fightTracker_encounter$key;
  fight: fightTracker_fight$key | null;
  state: FightState | null;
  npcCharacterIds: ReadonlySet<string>;
  rules: FightRules;
};

export function FightTracker({
  sessionId,
  encounter: encounterRef,
  fight: fightRef,
  state,
  npcCharacterIds,
  rules,
}: FightTrackerProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const showError = useErrorToast();
  const start = useStartSessionFightMutation();
  const reopen = useReopenSessionFightMutation();
  const encounter = useFragment(
    graphql`
      fragment fightTracker_encounter on Encounter {
        id
        title
        combatants {
          id
          name
          quantity
          entryId
          statblockId
          npcId
        }
        party {
          characterId
          name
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
      }
    `,
    fightRef,
  );
  const { id, title, combatants, party } = encounter;
  const input = { id: sessionId, encounterId: id };
  const startFight = () => void start.execute({ input: { ...input, locale } }).catch(showError);

  const referenceOf = ({ combatantId, characterId }: Fighter): EntryRef | null => {
    const source = combatants.find((combatant) => combatant.id === combatantId);

    if (source?.npcId) {
      return { kind: LinkKind.Article, id: source.npcId };
    }
    if (source?.statblockId) {
      return { kind: LinkKind.Statblock, id: source.statblockId };
    }
    if (source?.entryId) {
      return { kind: LinkKind.Compendium, id: source.entryId };
    }
    return characterId ? { kind: LinkKind.Character, id: characterId } : null;
  };

  if (!fight || !state) {
    const names = [
      ...combatants.map(({ name, quantity }) => (quantity > 1 ? `${quantity} × ${name}` : name)),
      ...party.flatMap(({ characterId, name, takesPart }) =>
        takesPart && !npcCharacterIds.has(characterId) && name ? [name] : [],
      ),
    ];

    return (
      <EmptyState
        icon={<Swords />}
        title={title}
        description={names.length > 0 ? names.join(', ') : t`Nobody takes part in this encounter yet.`}
        action={
          <Button
            variant={ButtonVariant.Primary}
            disabled={start.isProcessing || names.length === 0}
            onClick={startFight}
          >
            {t`Start the fight`}
          </Button>
        }
      />
    );
  }

  if (fight.endedAt) {
    return (
      <EmptyState
        icon={<Flag />}
        title={t`This fight has ended`}
        description={t`It ended in round ${fight.round}. Reopen it to go on, or start again with fresh values.`}
        action={
          <FightActions>
            <Button
              disabled={reopen.isProcessing || start.isProcessing}
              onClick={() => void reopen.execute({ input }).catch(showError)}
            >
              {t`Reopen`}
            </Button>
            <Button disabled={reopen.isProcessing || start.isProcessing} onClick={startFight}>
              {t`Start again`}
            </Button>
          </FightActions>
        }
      />
    );
  }

  return (
    <RunningFight
      sessionId={sessionId}
      encounter={encounter}
      state={state}
      rules={rules}
      hasNewCombatants={(fighters) => hasNewCombatants(encounter, fighters, npcCharacterIds)}
      isStarting={start.isProcessing}
      onAddCombatants={startFight}
      referenceOf={referenceOf}
    />
  );
}
