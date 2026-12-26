import { useLingui } from '@lingui/react/macro';
import { Pencil } from 'lucide-react';
import type { Ref } from 'react';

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
  penRef?: Ref<HTMLButtonElement>;
  onEdit?: () => void;
};

export function CharacterHeadAvatar({ character, penRef, onEdit }: CharacterHeadAvatarProps) {
  const { t } = useLingui();

  return (
    <HeadAvatarRoot>
      <CharacterAvatar character={character} size={AvatarSize.ExtraLarge} />
      {onEdit && (
        <AppThemeScope>
          <HeadAvatarEdit
            ref={penRef}
            label={t`Edit name, avatar and cover`}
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
