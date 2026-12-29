import { useLingui } from '@lingui/react/macro';
import { TriangleAlert, VenetianMask } from 'lucide-react';
import { graphql, useFragment } from 'react-relay';
import { Link } from 'react-router';

import { AvatarSize, Badge, Button, Card, CardContent, ControlSize, Heading, Tone } from '@lorewyrm/design-system';

import { characterPath, characterWorkflowPath } from '../routing/app-path';
import type { characterCard_character$key } from './__generated__/characterCard_character.graphql';
import { CharacterAvatar } from './character-avatar';
import { CharacterFooter, CharacterHeader, CharacterName } from './character-card.styled';
import { CharacterFacts } from './character-facts';
import { CharacterMenu } from './character-menu';
import { isFormerCharacter } from './character-status';
import { CharacterStatusBadge } from './character-status-badge';
import type { CharacterActions } from './use-character-actions';
import { useCharacterLabels } from './use-character-labels';

type CharacterCardProps = {
  character: characterCard_character$key;
  campaignId: string | null;
  actions: CharacterActions;
};

export function CharacterCard({ character: characterRef, campaignId, actions }: CharacterCardProps) {
  const { t } = useLingui();
  const { characterName } = useCharacterLabels();
  const character = useFragment(
    graphql`
      fragment characterCard_character on Character {
        id
        name
        status
        viewerCanEdit
        draft {
          workflowId
        }
        npcReturnRequestedAt
        migrationHold {
          reason
        }
        ...characterAvatar_character
        ...characterFacts_character
        ...characterMenu_character
      }
    `,
    characterRef,
  );
  const name = characterName(character.name);

  return (
    <Card role="listitem">
      <CardContent>
        <CharacterHeader>
          <CharacterAvatar character={character} size={AvatarSize.Medium} />
          <CharacterName>
            <Heading level={2}>
              <Link to={characterPath(campaignId, character.id)}>{name}</Link>
            </Heading>
          </CharacterName>
          <CharacterMenu character={character} campaignId={campaignId} actions={actions} />
        </CharacterHeader>
        <CharacterFacts character={character} inCampaign={campaignId !== null} />
        <CharacterFooter>
          <CharacterStatusBadge status={character.status} />
          {character.viewerCanEdit && character.migrationHold && (
            <Badge tone={Tone.Warning} icon={<TriangleAlert aria-hidden />}>
              {t`Former rules version`}
            </Badge>
          )}
          {character.npcReturnRequestedAt && (
            <Badge tone={Tone.Info} icon={<VenetianMask aria-hidden />}>
              {t`Asked back as an NPC`}
            </Badge>
          )}
          {character.draft &&
            character.viewerCanEdit &&
            !character.migrationHold &&
            !isFormerCharacter(character.status) && (
              <Button asChild size={ControlSize.Small}>
                <Link to={characterWorkflowPath(campaignId, character.id)} aria-label={t`Continue ${name}`}>
                  {t`Continue`}
                </Link>
              </Button>
            )}
        </CharacterFooter>
      </CardContent>
    </Card>
  );
}
