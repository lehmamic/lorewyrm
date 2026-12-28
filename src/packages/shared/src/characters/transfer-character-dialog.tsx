import { useLingui } from '@lingui/react/macro';
import { graphql } from 'react-relay';

import { useRevisitedQuery } from '../relay/use-revisited-query';
import type { transferCharacterDialogQuery } from './__generated__/transferCharacterDialogQuery.graphql';
import { ChoiceDialog, ChoiceFields } from './choice-dialog';

type TransferableCharacter = {
  name: string;
  ruleSystemId: string;
  campaignId: string;
  ownerId: string | null;
  viewerIsOwner: boolean;
};

type TransferCharacterDialogProps = {
  character: TransferableCharacter;
  isProcessing: boolean;
  onTransfer: (campaign: { id: string; name: string }) => void;
  onClose: () => void;
};

function CampaignChoice({ character, isProcessing, onTransfer, onClose }: TransferCharacterDialogProps) {
  const { t } = useLingui();
  const data = useRevisitedQuery<transferCharacterDialogQuery>(
    graphql`
      query transferCharacterDialogQuery {
        myCampaigns {
          id
          name
          viewerCanEdit
          ruleSystem {
            id
          }
          membership {
            members {
              userId
            }
          }
        }
      }
    `,
    {},
  );
  const { ownerId, viewerIsOwner } = character;
  const campaigns = data.myCampaigns.filter(
    (campaign) =>
      campaign.id !== character.campaignId &&
      campaign.ruleSystem.id === character.ruleSystemId &&
      (viewerIsOwner ||
        (campaign.viewerCanEdit &&
          (ownerId === null || campaign.membership.members.some((member) => member.userId === ownerId)))),
  );

  return (
    <ChoiceFields
      label={t`Campaign`}
      options={campaigns.map((campaign) => ({ value: campaign.id, label: campaign.name }))}
      emptyText={t`There is no other campaign with this rule system.`}
      submitLabel={t`Copy character`}
      isProcessing={isProcessing}
      onSubmit={(id) => onTransfer(campaigns.find((campaign) => campaign.id === id)!)}
      onClose={onClose}
    />
  );
}

export function TransferCharacterDialog(props: TransferCharacterDialogProps) {
  const { t } = useLingui();
  const { name } = props.character;

  return (
    <ChoiceDialog
      title={t`Copy ${name} to another campaign`}
      description={t`The other campaign gets an active copy that remembers where it came from. This character stays as it is.`}
      onClose={props.onClose}
    >
      <CampaignChoice {...props} />
    </ChoiceDialog>
  );
}
