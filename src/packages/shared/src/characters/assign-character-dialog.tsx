import { useLingui } from '@lingui/react/macro';
import { graphql } from 'react-relay';

import { useRevisitedQuery } from '../relay/use-revisited-query';
import type { assignCharacterDialogQuery } from './__generated__/assignCharacterDialogQuery.graphql';
import { isFormerCharacter } from './character-status';
import { ChoiceDialog, ChoiceFields } from './choice-dialog';
import type { AssignableCharacter } from './use-character-actions';
import { useCharacterLabels } from './use-character-labels';

type AssignCharacterDialogProps = {
  campaign: { id: string; name: string; ruleSystemId: string };
  isProcessing: boolean;
  onAssign: (character: AssignableCharacter) => void;
  onClose: () => void;
};

function CharacterChoice({ campaign, isProcessing, onAssign, onClose }: AssignCharacterDialogProps) {
  const { t } = useLingui();
  const { characterName, campaignName } = useCharacterLabels();
  const data = useRevisitedQuery<assignCharacterDialogQuery>(
    graphql`
      query assignCharacterDialogQuery {
        myCharacters {
          id
          name
          status
          ruleSystem {
            id
          }
          currentCampaign {
            campaignId
            name
            viewerCanOpen
          }
        }
      }
    `,
    {},
  );
  const characters = data.myCharacters.filter(
    (character) =>
      character.ruleSystem.id === campaign.ruleSystemId &&
      character.currentCampaign?.campaignId !== campaign.id &&
      !isFormerCharacter(character.status),
  );
  const find = (id: string) => characters.find((character) => character.id === id);

  return (
    <ChoiceFields
      label={t`Character`}
      options={characters.map((character) => ({ value: character.id, label: characterName(character.name) }))}
      hintOf={(id) => {
        const current = find(id)?.currentCampaign;
        return current ? t`Leaves ${campaignName(current.name)} and keeps it as history.` : undefined;
      }}
      emptyText={t`You have no other active character with this rule system.`}
      submitLabel={t`Assign character`}
      isProcessing={isProcessing}
      onSubmit={(id) => {
        const { name, currentCampaign } = find(id)!;
        onAssign({ id, name: characterName(name), currentCampaign: currentCampaign ?? null });
      }}
      onClose={onClose}
    />
  );
}

export function AssignCharacterDialog(props: AssignCharacterDialogProps) {
  const { t } = useLingui();

  return (
    <ChoiceDialog
      title={t`Assign my character`}
      description={t`A character plays in one campaign at a time.`}
      onClose={props.onClose}
    >
      <CharacterChoice {...props} />
    </ChoiceDialog>
  );
}
