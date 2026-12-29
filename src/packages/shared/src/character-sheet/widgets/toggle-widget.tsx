import { useLingui } from '@lingui/react/macro';
import { Check, Circle } from 'lucide-react';

import { StatToggle, ToggleChip } from '@lorewyrm/design-system';

import { boundKey, boundNumber } from '../bind-value';
import { useSheetPlay } from '../sheet-play';
import { ToggleRow } from './toggle-widget.styled';
import type { WidgetProps } from './widget-props';

export function ToggleWidget({ field, isCard, label, source }: WidgetProps) {
  const { t } = useLingui();
  const play = useSheetPlay();
  const isOn = (boundNumber(field.bind, source) ?? 0) > 0;
  const change = (next: boolean) => play?.change({ values: { [boundKey(field.bind)]: next ? 1 : null } });

  if (isCard) {
    return (
      <StatToggle
        label={label}
        isPressed={isOn}
        stateLabel={isOn ? t`On` : t`Off`}
        onPressedChange={play ? change : undefined}
      />
    );
  }

  return (
    <ToggleRow>
      <ToggleChip
        pressed={isOn}
        disabled={!play}
        icon={isOn ? <Check aria-hidden /> : <Circle aria-hidden />}
        onPressedChange={change}
      >
        {label}
      </ToggleChip>
    </ToggleRow>
  );
}
