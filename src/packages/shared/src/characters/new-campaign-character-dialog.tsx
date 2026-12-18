import { useLingui } from '@lingui/react/macro';

import { ChoiceDialog, ChoiceFields } from './choice-dialog';
import { noPlayer, usePlayerOptions } from './use-player-options';

type NewCampaignCharacterDialogProps = {
  campaignId: string;
  isProcessing: boolean;
  onCreate: (ownerId: string | null) => void;
  onClose: () => void;
};

function PlayerChoice({ campaignId, isProcessing, onCreate, onClose }: NewCampaignCharacterDialogProps) {
  const { t } = useLingui();

  return (
    <ChoiceFields
      label={t`Player`}
      options={usePlayerOptions(campaignId)}
      initialValue={noPlayer}
      hintOf={(value) =>
        value === noPlayer ? t`Only the game masters see this character until you give it to a player.` : undefined
      }
      emptyText={t`This campaign has no members.`}
      submitLabel={t`Create character`}
      isProcessing={isProcessing}
      onSubmit={(value) => onCreate(value === noPlayer ? null : value)}
      onClose={onClose}
    />
  );
}

export function NewCampaignCharacterDialog(props: NewCampaignCharacterDialogProps) {
  const { t } = useLingui();

  return (
    <ChoiceDialog
      title={t`New character`}
      description={t`Choose who plays the character. You can change this later.`}
      onClose={props.onClose}
    >
      <PlayerChoice {...props} />
    </ChoiceDialog>
  );
}
