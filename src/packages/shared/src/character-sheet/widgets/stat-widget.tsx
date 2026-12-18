import { useLingui } from '@lingui/react/macro';

import { ConditionMonitor, Stat } from '@dm-tool/design-system';

import { bindValue, boundKey, boundNumber } from '../bind-value';
import { isOverridden, ValueEditor } from './value-editor';
import { missingValue, type WidgetProps } from './widget-props';

function signed(value: number): string {
  return value < 0 ? `−${Math.abs(value)}` : `+${value}`;
}

export function StatWidget({ field, label, source, character }: WidgetProps) {
  const { t } = useLingui();
  const bound = bindValue(field.bind, source);
  const modifier = field.widget === 'stat' ? boundNumber(`${field.bind}Modifier`, source) : null;
  const valueKey = boundKey(field.bind);
  const hints = [
    ...(modifier === null ? [] : [signed(modifier)]),
    ...(isOverridden(character, valueKey) ? [t`Changed by hand`] : []),
  ];

  return (
    <Stat
      label={label}
      value={bound?.kind === 'value' ? String(bound.value) : missingValue}
      hint={hints.length > 0 ? hints.join(' · ') : undefined}
      action={
        field.edit && (
          <ValueEditor
            edit={field.edit}
            valueKey={valueKey}
            label={label}
            value={boundNumber(field.bind, source)}
            character={character}
          />
        )
      }
    />
  );
}

export function MonitorWidget({ field, label, source }: WidgetProps) {
  const { t } = useLingui();
  const value = boundNumber(field.bind, source);
  const max = boundNumber(field.max, source);

  if (value === null || max === null) {
    return <Stat label={label} value={value ?? missingValue} />;
  }
  return <ConditionMonitor label={label} value={value} max={max} valueLabel={t`${value} of ${max}`} />;
}
