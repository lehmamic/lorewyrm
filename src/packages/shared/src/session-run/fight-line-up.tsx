import { useLingui } from '@lingui/react/macro';
import { Swords } from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';

import { Alert, Button, ButtonVariant, Heading, HeadingSize } from '@lorewyrm/design-system';

import { useAnnounceUnsavedInput } from '../app-steering/unsaved-input-context';
import { CharacterStatus } from '../characters/character-status';
import { useCharacterLabels } from '../characters/use-character-labels';
import { EncounterHint } from '../encounters/encounter-builder.styled';
import { useErrorToast } from '../feedback/use-error-toast';
import { useLocale } from '../i18n/locale-provider';
import { FightActions } from './fight.styled';
import {
  choiceOf,
  emptyLineUp,
  isChanged,
  type LineUpCharacter,
  type PreparedCombatant,
  selectionInputOf,
  takesPart,
  withCharacters,
  withCombatant,
} from './line-up';
import { LineUpFooter, LineUpRoot } from './line-up.styled';
import { LineUpCharacters } from './line-up-characters';
import { LineUpCombatants, LineUpRow } from './line-up-combatants';
import { type LineUpSources, useRefreshLineUp } from './use-line-up-sources';
import { useStartSessionFightMutation } from './use-start-session-fight-mutation';

type FightLineUpProps = {
  sessionId: string;
  encounterId: string;
  title: string;
  party: readonly LineUpCharacter[];
  hasFixedParty: boolean;
  combatants: readonly PreparedCombatant[];
  sources: LineUpSources;
  onCancel?: () => void;
  // Every hazard of the encounter comes along
  hasHazards: boolean;
  renderHazards: (party: readonly LineUpCharacter[]) => ReactNode;
};

export function FightLineUp({
  sessionId,
  encounterId,
  title,
  party,
  hasFixedParty,
  combatants,
  sources,
  onCancel,
  hasHazards,
  renderHazards,
}: FightLineUpProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const showError = useErrorToast();
  const { characterName } = useCharacterLabels();
  const { execute, isProcessing } = useStartSessionFightMutation();
  const rootRef = useRef<HTMLElement>(null);
  const headingId = useId();
  const [lineUp, setLineUp] = useState(emptyLineUp);
  const isReplacing = onCancel !== undefined;
  useRefreshLineUp(sources.scope.campaignId, encounterId);
  useAnnounceUnsavedInput(isChanged(lineUp));

  useEffect(() => {
    if (isReplacing) {
      rootRef.current?.focus();
    }
  }, [isReplacing]);

  const chosenIds = party.filter((character) => takesPart(lineUp, character)).map(({ characterId }) => characterId);
  const leftOut = hasFixedParty
    ? party
        .filter(({ characterId, status }) => status === CharacterStatus.Active && !chosenIds.includes(characterId))
        .filter((character) => !character.takesPart)
        .map(({ name }) => characterName(name))
        .join(', ')
    : '';
  const isEmpty =
    !hasHazards &&
    chosenIds.length === 0 &&
    !combatants.some((combatant) => choiceOf(lineUp, combatant).isIn) &&
    !lineUp.added.some(({ isIn }) => isIn);

  const start = () =>
    void execute({
      input: {
        id: sessionId,
        encounterId,
        locale,
        selection: isChanged(lineUp) ? selectionInputOf(lineUp) : null,
      },
    }).catch(showError);

  return (
    <LineUpRoot ref={rootRef} tabIndex={-1} aria-labelledby={headingId}>
      <Heading level={2} size={HeadingSize.Medium} id={headingId}>
        {title}
      </Heading>
      <LineUpCharacters
        characters={party}
        chosenIds={chosenIds}
        onChange={(next) => setLineUp((current) => withCharacters(current, party, next))}
        emptyText={t`No finished character belongs to this campaign yet.`}
      >
        {leftOut && (
          <Alert
            description={t`The characters of this encounter are a fixed choice without ${leftOut}. Select them here to bring them in.`}
          />
        )}
      </LineUpCharacters>
      <LineUpCombatants
        sources={sources}
        takenNpcIds={new Set(combatants.map(({ npcId }) => npcId))}
        added={lineUp.added}
        onAddedChange={(update) => setLineUp((current) => ({ ...current, added: update(current.added) }))}
        emptyText={t`Nobody here yet. Add monsters, own stat blocks or NPCs.`}
        prepared={combatants.map((combatant) => {
          const { isIn, quantity } = choiceOf(lineUp, combatant);
          const choose = (change: Partial<{ isIn: boolean; quantity: number }>) =>
            setLineUp((current) => withCombatant(current, combatant, change));

          return (
            <LineUpRow
              key={combatant.id}
              row={{ ...combatant, quantity }}
              isIn={isIn}
              onToggle={(next) => choose({ isIn: next })}
              onQuantity={(next) => choose({ quantity: next })}
            />
          );
        })}
      />
      {renderHazards(party.filter(({ characterId }) => chosenIds.includes(characterId)))}
      <LineUpFooter>
        <EncounterHint role="status">
          {isEmpty
            ? t`Choose at least one who takes part.`
            : t`Changes here stay in this fight. The encounter keeps its choice.`}
        </EncounterHint>
        <FightActions>
          <Button
            variant={ButtonVariant.Primary}
            iconStart={<Swords aria-hidden />}
            disabled={isProcessing || isEmpty}
            onClick={start}
          >
            {t`Start the fight`}
          </Button>
          {onCancel && (
            <Button variant={ButtonVariant.Ghost} disabled={isProcessing} onClick={onCancel}>
              {t`Cancel`}
            </Button>
          )}
        </FightActions>
      </LineUpFooter>
    </LineUpRoot>
  );
}
