import { useLingui } from '@lingui/react/macro';
import type { Ref } from 'react';

import { Alert, Tone } from '@lorewyrm/design-system';

import { OpenPointButton, OpenPointList } from './open-points.styled';

export type OpenPoint = { id: string; stepLabel: string; message: string; open: () => void };

export function OpenPoints({ points, ref }: { points: readonly OpenPoint[]; ref: Ref<HTMLDivElement> }) {
  const { t } = useLingui();

  return (
    <Alert ref={ref} tabIndex={-1} tone={Tone.Warning} role="status" title={t`Still open before you can finish`}>
      <OpenPointList>
        {points.map(({ id, stepLabel, message, open }) => (
          <li key={id}>
            <OpenPointButton type="button" onClick={open}>
              <strong>{stepLabel}</strong> {message}
            </OpenPointButton>
          </li>
        ))}
      </OpenPointList>
    </Alert>
  );
}
