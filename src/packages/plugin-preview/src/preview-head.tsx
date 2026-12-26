import { useLingui } from '@lingui/react/macro';
import { EllipsisVertical } from 'lucide-react';
import type { ReactNode } from 'react';

import { Avatar, AvatarSize, Badge, Button, IconButton, Text, TextColor, TextSize } from '@lorewyrm/design-system';
import type { PluginPack } from '@lorewyrm/plugin-api';
import { HeadContext, useLocale } from '@lorewyrm/shared/character-sheet';

import { PlaceholderActions, PlaceholderRow } from './preview-head.styled';

export function PreviewHead({ pack, children }: { pack: PluginPack; children: ReactNode }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const name = t`Character name`;
  const flows = (pack.workflows ?? []).filter(({ kind }) => kind !== 'create');
  const parts = {
    avatar: <Avatar name={name} alt="" size={AvatarSize.ExtraLarge} />,
    name: (
      <PlaceholderRow>
        <Text size={TextSize.Large}>{name}</Text>
        <PlaceholderActions>
          {flows.map(({ id, label }) => (
            <Button key={id} disabled>
              {label[locale] ?? label.en}
            </Button>
          ))}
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
