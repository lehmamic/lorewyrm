import { graphql, useFragment } from 'react-relay';

import { Avatar, type AvatarSize } from '@lorewyrm/design-system';

import { useCoverUrl } from '../images/image-url-context';
import type { characterAvatar_character$key } from './__generated__/characterAvatar_character.graphql';
import { useCharacterLabels } from './use-character-labels';

export type CharacterAvatarProps = {
  character: characterAvatar_character$key;
  size: AvatarSize;
};

export function CharacterAvatar({ character: characterRef, size }: CharacterAvatarProps) {
  const { characterName } = useCharacterLabels();
  const { name, images } = useFragment(
    graphql`
      fragment characterAvatar_character on Character {
        name
        images {
          avatarImageId
        }
      }
    `,
    characterRef,
  );
  const url = useCoverUrl(images.avatarImageId);

  return <Avatar name={characterName(name)} alt="" size={size} src={url ?? undefined} />;
}
