import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

import type { DerivedStats, SheetRest } from '@lorewyrm/plugin-api';

export function useDieLabel() {
  const { t } = useLingui();

  return useCallback(
    (rests: readonly SheetRest[], resource: string, values: DerivedStats['values']): string | null => {
      const spend = rests.find((rest) => rest.spend?.resource === resource)?.spend;
      const sides = spend ? values[spend.sides] : undefined;
      return sides !== undefined && Number.isInteger(sides) && sides > 0 ? t`d${sides}` : null;
    },
    [t],
  );
}
