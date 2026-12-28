import { useLingui } from '@lingui/react/macro';
import { Pencil } from 'lucide-react';
import type { Ref } from 'react';

import { AppThemeScope, AvatarSize, ButtonVariant, ControlSize } from '@lorewyrm/design-system';

import { CharacterAvatar, type CharacterAvatarProps } from './character-avatar';
import { HeadAvatarEdit, HeadAvatarRoot } from './character-head.styled';

type CharacterHeadAvatarProps = Pick<CharacterAvatarProps, 'character'> & {
  penRef?: Ref<HTMLButtonElement>;
  onEdit?: () => void;
  editLabel?: string;
};

export function CharacterHeadAvatar({ character, penRef, onEdit, editLabel }: CharacterHeadAvatarProps) {
  const { t } = useLingui();

  return (
    <HeadAvatarRoot>
      <CharacterAvatar character={character} size={AvatarSize.ExtraLarge} />
      {onEdit && (
        <AppThemeScope>
          <HeadAvatarEdit
            ref={penRef}
            label={editLabel ?? t`Edit name, avatar and cover`}
            icon={<Pencil aria-hidden />}
            variant={ButtonVariant.Secondary}
            size={ControlSize.Small}
            onClick={onEdit}
          />
        </AppThemeScope>
      )}
    </HeadAvatarRoot>
  );
}
