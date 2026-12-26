import { useLingui } from '@lingui/react/macro';

import { ConditionMonitor, Stat } from '@lorewyrm/design-system';

import { useMeasures } from '../../measures/use-measures';
import { ValueName } from '../../rule-engine/value-name';
import { bindValue, boundKey, boundNumber } from '../bind-value';
import { signed } from '../signed';
import { isOverridden, useEditingPlay, ValueEditor } from './value-editor';
import { missingValue, type WidgetProps } from './widget-props';

export function StatWidget({ field, label, source, character, pack }: WidgetProps) {
  const { t } = useLingui();
  const measures = useMeasures();
  const isEditable = useEditingPlay(field.edit) !== null;
  const bound = bindValue(field.bind, source);
  const modifier = field.widget === 'stat' ? boundNumber(`${field.bind}Modifier`, source) : null;
  const valueKey = boundKey(field.bind);
  const shown = measures.labelled({ label, value: bound?.kind === 'value' ? String(bound.value) : missingValue });
  const hints = [
    ...(modifier === null ? [] : [signed(modifier)]),
    ...(isOverridden(character, valueKey) ? [t`Changed by hand`] : []),
  ];

  return (
    <Stat
      label={
        <ValueName pack={pack} valueKey={valueKey}>
          {shown.label}
        </ValueName>
      }
      value={shown.value}
      hint={hints.length > 0 ? hints.join(' · ') : undefined}
      action={
        isEditable && (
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
