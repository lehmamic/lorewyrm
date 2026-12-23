import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';

import { MeasurementSystem } from './measurement-system';

export function useMeasurementSystemOptions(): Array<{ value: MeasurementSystem; label: string }> {
  const { t } = useLingui();

  return useMemo(
    () => [
      { value: MeasurementSystem.Metric, label: t`Metric` },
      { value: MeasurementSystem.Imperial, label: t`Imperial` },
    ],
    [t],
  );
}
