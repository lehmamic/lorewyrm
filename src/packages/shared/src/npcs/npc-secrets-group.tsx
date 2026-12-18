import { useLingui } from '@lingui/react/macro';
import { EyeOff } from 'lucide-react';
import { type ReactNode, useId } from 'react';

import { Badge, Heading, HeadingSize } from '@dm-tool/design-system';

import { NpcSecrets, NpcSecretsHeader } from './npc.styled';

export function NpcSecretsGroup({ level, children }: { level: 2 | 3; children: ReactNode }) {
  const { t } = useLingui();
  const headingId = useId();

  return (
    <NpcSecrets aria-labelledby={headingId}>
      <NpcSecretsHeader>
        <Heading level={level} size={HeadingSize.Large} id={headingId}>
          {t`Behind the screen`}
        </Heading>
        <Badge icon={<EyeOff aria-hidden />}>{t`Game masters only`}</Badge>
      </NpcSecretsHeader>
      {children}
    </NpcSecrets>
  );
}
