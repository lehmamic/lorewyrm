import { useLingui } from '@lingui/react/macro';
import { graphql, useFragment } from 'react-relay';

import { Text, TextColor, TextSize } from '@lorewyrm/design-system';

import { usePersonName } from '../members/use-person-name';
import type { characterFacts_character$key } from './__generated__/characterFacts_character.graphql';
import { useCharacterLabels } from './use-character-labels';

type CharacterFactsProps = {
  character: characterFacts_character$key;
  inCampaign: boolean;
};

export function CharacterFacts({ character: characterRef, inCampaign }: CharacterFactsProps) {
  const { t } = useLingui();
  const personName = usePersonName();
  const { campaignName } = useCharacterLabels();
  const { ruleSystem, owner, currentCampaign, viewerIsOwner, isCompanion } = useFragment(
    graphql`
      fragment characterFacts_character on Character {
        viewerIsOwner
        isCompanion
        ruleSystem {
          name
        }
        owner {
          displayName
        }
        currentCampaign {
          name
        }
      }
    `,
    characterRef,
  );

  const playerText = () => {
    if (viewerIsOwner) {
      return t`Your character`;
    }
    if (owner) {
      return t`Played by ${personName(owner)}`;
    }
    return isCompanion ? t`Accompanies the group` : t`No player yet`;
  };
  const placeText = () => (currentCampaign ? campaignName(currentCampaign.name) : t`No campaign`);

  return (
    <Text size={TextSize.Small} color={TextColor.Muted}>
      {inCampaign ? playerText() : `${ruleSystem.name} · ${placeText()}`}
    </Text>
  );
}
