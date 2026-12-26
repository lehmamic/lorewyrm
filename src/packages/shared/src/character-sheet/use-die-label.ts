import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

export function useDieLabel() {
  const { t } = useLingui();

  return useCallback(
    (sides: number | undefined): string | null =>
      sides !== undefined && Number.isInteger(sides) && sides > 0 ? t`d${sides}` : null,
    [t],
  );
}
