import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';

import type { NpcTextField } from './npc-text-field';

export function useNpcLabels(): Record<NpcTextField, string> {
  const { t } = useLingui();

  return useMemo(
    () => ({
      appearance: t({ message: 'Appearance', context: 'Looks of a person' }),
      background: t`Background`,
      motivation: t`Motivation`,
      relationships: t`Relationships`,
      rumours: t`Rumours`,
      secret: t`Secret`,
    }),
    [t],
  );
}
