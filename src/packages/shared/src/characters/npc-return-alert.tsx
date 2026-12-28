import { useLingui } from '@lingui/react/macro';
import { graphql, useFragment } from 'react-relay';

import { Alert, Button, ButtonVariant, Tone } from '@lorewyrm/design-system';

import { usePersonName } from '../members/use-person-name';
import type { npcReturnAlert_character$key } from './__generated__/npcReturnAlert_character.graphql';
import { AlertButtons } from './alert-buttons.styled';
import type { CharacterActions } from './use-character-actions';
import { useCharacterLabels } from './use-character-labels';

type NpcReturnAlertProps = {
  character: npcReturnAlert_character$key;
  actions: CharacterActions;
  onGone: () => void;
};

export function NpcReturnAlert({ character: characterRef, actions, onGone }: NpcReturnAlertProps) {
  const { t } = useLingui();
  const personName = usePersonName();
  const { characterName } = useCharacterLabels();
  const character = useFragment(
    graphql`
      fragment npcReturnAlert_character on Character {
        id
        name
        viewerIsOwner
        viewerCanMakeNpc
        npcReturnRequestedAt
        owner {
          displayName
        }
      }
    `,
    characterRef,
  );

  if (!character.npcReturnRequestedAt) {
    return null;
  }

  const { id, owner, viewerIsOwner, viewerCanMakeNpc } = character;
  const name = characterName(character.name);

  if (viewerIsOwner) {
    return (
      <Alert
        tone={Tone.Info}
        role="status"
        title={t`The game master wants to play ${name} as an NPC again`}
        description={t`If you agree, the character leaves your list and only the game master sees it. Everything on the sheet stays as it is.`}
        action={
          <AlertButtons>
            <Button
              variant={ButtonVariant.Ghost}
              disabled={actions.isChangingNpcReturn}
              onClick={() => void actions.answerNpcReturn(id, name, false)}
            >
              {t`Keep the character`}
            </Button>
            <Button
              variant={ButtonVariant.Primary}
              disabled={actions.isChangingNpcReturn}
              onClick={() => void actions.answerNpcReturn(id, name, true).then((isDone) => isDone && onGone())}
            >
              {t`Agree`}
            </Button>
          </AlertButtons>
        }
      />
    );
  }

  const player = owner ? personName(owner) : '';
  return (
    <Alert
      tone={Tone.Info}
      role="status"
      title={t`Waiting for ${player}`}
      description={t`The character becomes an NPC again when the player agrees.`}
      action={
        viewerCanMakeNpc && (
          <Button disabled={actions.isChangingNpcReturn} onClick={() => void actions.withdrawNpcReturn(id, name)}>
            {t`Withdraw the request`}
          </Button>
        )
      }
    />
  );
}
