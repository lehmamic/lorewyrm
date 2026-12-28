import { useLingui } from '@lingui/react/macro';
import { EyeOff } from 'lucide-react';
import { type ReactNode, useId } from 'react';

import { Badge, Heading, HeadingSize } from '@lorewyrm/design-system';

import { LogSecret, LogSecretHeader } from './session-logs.styled';

type LogSecretPartProps = {
  level: 4 | 5;
  isReleased: boolean;
  children: ReactNode;
};

export function LogSecretPart({ level, isReleased, children }: LogSecretPartProps) {
  const { t } = useLingui();
  const headingId = useId();

  return (
    <LogSecret aria-labelledby={headingId}>
      <LogSecretHeader>
        <Heading level={level} size={HeadingSize.Small} id={headingId}>
          {t`Secret part`}
        </Heading>
        {!isReleased && <Badge icon={<EyeOff aria-hidden />}>{t`Only game masters`}</Badge>}
      </LogSecretHeader>
      {children}
    </LogSecret>
  );
}
