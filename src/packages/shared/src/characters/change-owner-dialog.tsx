import { useLingui } from '@lingui/react/macro';

import { ChoiceDialog, ChoiceFields } from './choice-dialog';
import { noPlayer, usePlayerOptions } from './use-player-options';

type ChangeOwnerDialogProps = {
  name: string;
  campaignId: string;
  ownerId: string | null;
  isCompanion: boolean;
  isProcessing: boolean;
  onChange: (ownerId: string | null) => void;
  onClose: () => void;
};

function OwnerChoice({
  campaignId,
  ownerId,
  isProcessing,
  onChange,
  onClose,
}: Omit<ChangeOwnerDialogProps, 'name' | 'isCompanion'>) {
  const { t } = useLingui();

  return (
    <ChoiceFields
      label={t`Player`}
      options={usePlayerOptions(campaignId)}
      initialValue={ownerId ?? noPlayer}
      hintOf={(value) =>
        value === noPlayer ? t`Only the game masters see this character until you give it to a player.` : undefined
      }
      emptyText={t`This campaign has no members.`}
      submitLabel={t`Save`}
      isProcessing={isProcessing}
      onSubmit={(value) => onChange(value === noPlayer ? null : value)}
      onClose={onClose}
    />
  );
}

export function ChangeOwnerDialog({ name, isCompanion, ...props }: ChangeOwnerDialogProps) {
  const { t } = useLingui();

  return (
    <ChoiceDialog
      title={t`Change the player of ${name}`}
      description={
        isCompanion
          ? t`The player sees the whole character sheet with its notes. It becomes an NPC again only when the player agrees.`
          : t`The player sees the character in their own list and can take it to other campaigns.`
      }
      onClose={props.onClose}
    >
      <OwnerChoice {...props} />
    </ChoiceDialog>
  );
}
