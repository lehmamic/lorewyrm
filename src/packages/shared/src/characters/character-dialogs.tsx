import { graphql, useFragment } from 'react-relay';

import type { characterDialogs_character$key } from './__generated__/characterDialogs_character.graphql';
import { ChangeOwnerDialog } from './change-owner-dialog';
import { CharacterDialog } from './character-dialog';
import { CharacterImagesDialog } from './character-images-dialog';
import { TransferCharacterDialog } from './transfer-character-dialog';
import type { CharacterActions } from './use-character-actions';
import { useCharacterLabels } from './use-character-labels';

type CharacterDialogsProps = {
  character: characterDialogs_character$key;
  dialog: CharacterDialog | null;
  actions: CharacterActions;
  onClose: () => void;
};

export function CharacterDialogs({ character: characterRef, dialog, actions, onClose }: CharacterDialogsProps) {
  const { characterName } = useCharacterLabels();
  const character = useFragment(
    graphql`
      fragment characterDialogs_character on Character {
        id
        name
        viewerIsOwner
        isCompanion
        ruleSystem {
          id
        }
        owner {
          userId
        }
        currentCampaign {
          campaignId
        }
        ...characterImagesDialog_character
      }
    `,
    characterRef,
  );

  const { id, currentCampaign: campaign, viewerIsOwner } = character;
  const name = characterName(character.name);
  const ownerId = character.owner?.userId ?? null;

  return (
    <>
      {dialog === CharacterDialog.Images && <CharacterImagesDialog character={character} onClose={onClose} />}
      {dialog === CharacterDialog.Transfer && campaign && (
        <TransferCharacterDialog
          character={{
            name,
            ruleSystemId: character.ruleSystem.id,
            campaignId: campaign.campaignId,
            ownerId,
            viewerIsOwner,
          }}
          isProcessing={actions.isTransferring}
          onTransfer={(target) => void actions.transfer(id, name, target).then((isDone) => isDone && onClose())}
          onClose={onClose}
        />
      )}
      {dialog === CharacterDialog.Owner && campaign && (
        <ChangeOwnerDialog
          name={name}
          campaignId={campaign.campaignId}
          ownerId={ownerId}
          isCompanion={character.isCompanion}
          isProcessing={actions.isChangingOwner}
          onChange={(next) => {
            if (next === ownerId) {
              onClose();
              return;
            }
            void actions.changeOwner(id, name, ownerId, next).then((isDone) => isDone && onClose());
          }}
          onClose={onClose}
        />
      )}
    </>
  );
}
