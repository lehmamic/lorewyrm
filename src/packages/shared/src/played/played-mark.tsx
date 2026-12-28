import { useLingui } from '@lingui/react/macro';
import { Check } from 'lucide-react';

import { PlayedMarkRoot } from './played-mark.styled';

export function PlayedMark() {
  const { t } = useLingui();

  return (
    <PlayedMarkRoot>
      <Check aria-hidden />
      {t`Played`}
    </PlayedMarkRoot>
  );
}
