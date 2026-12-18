import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

import { CharacterStatus } from './character-status';

export function useCharacterLabels() {
  const { t } = useLingui();

  const statusLabel = useCallback(
    (status: string) => {
      switch (status) {
        case CharacterStatus.Draft:
          return t`In creation`;
        case CharacterStatus.Dead:
          return t`Dead`;
        case CharacterStatus.Retired:
          return t`Retired`;
        default:
          return t`Active`;
      }
    },
    [t],
  );
  const characterName = useCallback((name: string | null | undefined) => name ?? t`Unnamed character`, [t]);
  const campaignName = useCallback((name: string | null | undefined) => name ?? t`Deleted campaign`, [t]);

  return { statusLabel, characterName, campaignName };
}
