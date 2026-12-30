import { useLingui } from '@lingui/react/macro';
import { Check, Circle } from 'lucide-react';

import { StatToggle, ToggleChip, VisuallyHidden } from '@lorewyrm/design-system';

import { useValueEntry, ValueName } from '../../rule-engine/value-name';
import { boundKey, boundNumber } from '../bind-value';
import { useSheetPlay } from '../sheet-play';
import { ToggleName, ToggleRow } from './toggle-widget.styled';
import type { WidgetProps } from './widget-props';

export function ToggleWidget({ field, isCard, label, source, pack }: WidgetProps) {
  const { t } = useLingui();
  const play = useSheetPlay();
  const isOn = (boundNumber(field.bind, source) ?? 0) > 0;
  const valueKey = boundKey(field.bind);
  const hasEntry = useValueEntry(pack)(valueKey) !== undefined;
  const change = (next: boolean) => play?.change({ values: { [valueKey]: next ? 1 : null } });
  const stateLabel = isOn ? t`On` : t`Off`;

  if (isCard) {
    return (
      <StatToggle
        label={label}
        shownLabel={
          <ValueName pack={pack} valueKey={valueKey}>
            {label}
          </ValueName>
        }
        isPressed={isOn}
        stateLabel={stateLabel}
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
        {hasEntry ? (
          <>
            <VisuallyHidden>{label}</VisuallyHidden>
            <span aria-hidden>{stateLabel}</span>
          </>
        ) : (
          label
        )}
      </ToggleChip>
      {hasEntry && (
        <ToggleName>
          <ValueName pack={pack} valueKey={valueKey}>
            {label}
          </ValueName>
        </ToggleName>
      )}
    </ToggleRow>
  );
}
