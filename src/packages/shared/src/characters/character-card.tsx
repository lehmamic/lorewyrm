import { useLingui } from '@lingui/react/macro';
import { Trash2 } from 'lucide-react';
import { graphql, useFragment } from 'react-relay';
import { Link } from 'react-router';

import { Badge, Button, Card, CardContent, ControlSize, Heading, IconButton, Tone } from '@dm-tool/design-system';

import { characterPath, characterWorkflowPath } from '../routing/app-path';
import type { characterCard_character$key } from './__generated__/characterCard_character.graphql';
import { CharacterFooter, CharacterHeader, CharacterName } from './character-card.styled';
import { CharacterStatus } from './character-status';

type CharacterCardProps = {
  character: characterCard_character$key;
  campaignId: string;
  onDelete: (id: string, name: string) => void;
};

export function CharacterCard({ character: characterRef, campaignId, onDelete }: CharacterCardProps) {
  const { t } = useLingui();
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
      }
    `,
    characterRef,
  );
  const name = character.name ?? t`Unnamed character`;
  const isDraft = character.status === CharacterStatus.Draft;

  return (
    <Card role="listitem">
      <CardContent>
        <CharacterHeader>
          <CharacterName>
            <Heading level={2}>
              <Link to={characterPath(campaignId, character.id)}>{name}</Link>
            </Heading>
          </CharacterName>
          {character.viewerCanEdit && (
            <IconButton
              label={t`Delete ${name}`}
              icon={<Trash2 aria-hidden />}
              onClick={() => onDelete(character.id, name)}
            />
          )}
        </CharacterHeader>
        <CharacterFooter>
          <Badge tone={isDraft ? Tone.Warning : Tone.Success}>{isDraft ? t`In creation` : t`Ready`}</Badge>
          {character.draft && character.viewerCanEdit && (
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
