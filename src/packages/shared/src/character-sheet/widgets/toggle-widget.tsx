import { Check, Circle } from 'lucide-react';

import { ToggleChip } from '@lorewyrm/design-system';

import { boundKey, boundNumber } from '../bind-value';
import { useSheetPlay } from '../sheet-play';
import { ToggleRow } from './toggle-widget.styled';
import type { WidgetProps } from './widget-props';

export function ToggleWidget({ field, label, source }: WidgetProps) {
  const play = useSheetPlay();
  const isOn = (boundNumber(field.bind, source) ?? 0) > 0;

  return (
    <ToggleRow>
      <ToggleChip
        pressed={isOn}
        disabled={!play}
        icon={isOn ? <Check aria-hidden /> : <Circle aria-hidden />}
        onPressedChange={(next) => play?.change({ values: { [boundKey(field.bind)]: next ? 1 : null } })}
      >
        {label}
      </ToggleChip>
    </ToggleRow>
  );
}
