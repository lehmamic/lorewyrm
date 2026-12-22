import { useLingui } from '@lingui/react/macro';
import { type ReactNode, useId } from 'react';

import { Heading, HeadingSize } from '@lorewyrm/design-system';

import { NpcSecrets, NpcSecretsHeader } from './npc.styled';
import { NpcGameMasterBadge } from './npc-game-master-badge';

export function NpcSecretsGroup({
  level,
  isCompact = false,
  children,
}: {
  level: 2 | 3;
  isCompact?: boolean;
  children: ReactNode;
}) {
  const { t } = useLingui();
  const headingId = useId();

  return (
    <NpcSecrets aria-labelledby={headingId}>
      <NpcSecretsHeader>
        <Heading level={level} size={isCompact ? HeadingSize.Medium : HeadingSize.Large} id={headingId}>
          {t`Behind the screen`}
        </Heading>
        <NpcGameMasterBadge />
      </NpcSecretsHeader>
      {children}
    </NpcSecrets>
  );
}
