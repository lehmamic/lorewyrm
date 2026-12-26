import { useLingui } from '@lingui/react/macro';
import { Pencil } from 'lucide-react';

import { AppThemeScope, AvatarSize, ButtonVariant, ControlSize } from '@lorewyrm/design-system';
import type { HeaderLayout } from '@lorewyrm/plugin-api';

import { CharacterAvatar, type CharacterAvatarProps } from './character-avatar';
import { HeadAvatarEdit, HeadAvatarRoot } from './character-head.styled';

export const fallbackHeadLayout: HeaderLayout = {
  rows: [
    {
      columns: [{ id: 'app.lead', width: 'wide', blocks: [{ part: 'avatar' }, { part: 'name' }, { part: 'status' }] }],
    },
  ],
};

type CharacterHeadAvatarProps = Pick<CharacterAvatarProps, 'character'> & {
  onEdit?: (opener: HTMLElement) => void;
};

export function CharacterHeadAvatar({ character, onEdit }: CharacterHeadAvatarProps) {
  const { t } = useLingui();

  return (
    <HeadAvatarRoot>
      <CharacterAvatar character={character} size={AvatarSize.ExtraLarge} />
      {onEdit && (
        <AppThemeScope>
          <HeadAvatarEdit
            label={t`Edit name, avatar and cover`}
            icon={<Pencil aria-hidden />}
            variant={ButtonVariant.Secondary}
            size={ControlSize.Small}
            onClick={(event) => onEdit(event.currentTarget)}
          />
        </AppThemeScope>
      )}
    </HeadAvatarRoot>
  );
}
