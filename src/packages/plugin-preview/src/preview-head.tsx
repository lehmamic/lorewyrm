import { useLingui } from '@lingui/react/macro';
import { EllipsisVertical } from 'lucide-react';
import type { ReactNode } from 'react';

import { Avatar, AvatarSize, Badge, IconButton, Text, TextColor, TextSize } from '@lorewyrm/design-system';
import { HeadContext } from '@lorewyrm/shared/character-sheet';

import { PlaceholderActions, PlaceholderRow } from './preview-head.styled';

type PreviewHeadProps = { name: string | null; flows: ReactNode; children: ReactNode };

export function PreviewHead({ name: given, flows, children }: PreviewHeadProps) {
  const { t } = useLingui();
  const name = given ?? t`Character name`;
  const parts = {
    avatar: <Avatar name={name} alt="" size={AvatarSize.ExtraLarge} />,
    name: (
      <PlaceholderRow>
        <Text size={TextSize.Large}>{name}</Text>
        <PlaceholderActions>
          {flows}
          <IconButton label={t`Actions`} icon={<EllipsisVertical aria-hidden />} tooltip={false} disabled />
        </PlaceholderActions>
      </PlaceholderRow>
    ),
    status: (
      <PlaceholderActions>
        <Badge>{t`Status`}</Badge>
        <Text size={TextSize.Small} color={TextColor.Muted}>
          {t`Player`}
        </Text>
      </PlaceholderActions>
    ),
  };

  return <HeadContext value={{ parts }}>{children}</HeadContext>;
}
