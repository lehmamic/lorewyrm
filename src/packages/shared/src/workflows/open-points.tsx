import { useLingui } from '@lingui/react/macro';
import { ArrowRight } from 'lucide-react';
import type { Ref } from 'react';

import { Alert, Tone } from '@lorewyrm/design-system';

import { OpenPointButton, OpenPointList, OpenPointMessage, OpenPointStep } from './open-points.styled';

export type OpenPoint = { id: string; stepLabel: string; count: number; messages: string[]; open: () => void };

export function OpenPoints({ points, ref }: { points: readonly OpenPoint[]; ref: Ref<HTMLDivElement> }) {
  const { t } = useLingui();

  return (
    <Alert ref={ref} tabIndex={-1} tone={Tone.Warning} role="status" title={t`Still open before you can finish`}>
      <OpenPointList>
        {points.map(({ id, stepLabel, count, messages, open }) => (
          <li key={id}>
            <OpenPointButton type="button" onClick={open}>
              <OpenPointStep>
                <strong>{stepLabel}</strong> <span>{t`${count} open`}</span> <ArrowRight aria-hidden />
              </OpenPointStep>{' '}
              {messages.map((message, position) => (
                <OpenPointMessage key={position}>{message} </OpenPointMessage>
              ))}
            </OpenPointButton>
          </li>
        ))}
      </OpenPointList>
    </Alert>
  );
}
