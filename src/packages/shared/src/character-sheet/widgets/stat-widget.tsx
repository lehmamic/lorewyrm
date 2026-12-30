import { useLingui } from '@lingui/react/macro';
import { Fragment } from 'react';

import { ConditionMonitor, Stat } from '@lorewyrm/design-system';

import { useLocale } from '../../i18n/locale-provider';
import { localizeDice } from '../../loot/dice-expression';
import { useMeasures } from '../../measures/use-measures';
import { DescribedRoll } from '../../rolls/described-roll';
import { ValueName } from '../../rule-engine/value-name';
import { bindValue, boundKey, boundNumber } from '../bind-value';
import { isImpossible, rollValue } from '../roll-circumstance';
import { RollMark } from '../roll-mark';
import { RollText } from '../sheet-field.styled';
import { numberText, signed } from '../signed';
import { valueRoll, withZeroBonus } from '../value-roll';
import { isOverridden, useEditingPlay, ValueEditor } from './value-editor';
import { ValueRollButton } from './value-roll.styled';
import { missingValue, type WidgetProps } from './widget-props';

export function StatWidget({ field, isDense, label, source, character, data, pack, localize }: WidgetProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const measures = useMeasures();
  const isEditable = useEditingPlay(field.edit) !== null;
  const bound = bindValue(field.bind, source);
  const modifier = field.widget === 'stat' ? boundNumber(`${field.bind}Modifier`, source) : null;
  const number = boundNumber(field.bind, source);
  const valueKey = boundKey(field.bind);
  const text = bound?.kind === 'text' ? localize(bound.text) : null;
  const value = bound?.kind === 'value' ? numberText(field, bound.value) : text;
  const shown = measures.labelled({ label, value: value ?? missingValue });
  const hasRoll = !isDense && field.widget !== 'resource';
  const own = hasRoll ? valueRoll(field, data.rolls, modifier === null ? number : null) : null;
  const rollText = own && localizeDice(measures.text(rollValue(own.roll)), locale);
  const button = own && !isImpossible(own.roll.circumstance) && (
    <DescribedRoll
      roll={own.roll}
      label={shown.label}
      shown={measures.text(rollValue(own.roll))}
      as={ValueRollButton}
      nameDice={withZeroBonus(own.roll)}
      fallback={own.place === 'value' ? rollText : <RollText>{rollText}</RollText>}
    />
  );
  const isInValue = own?.place === 'value' && button;
  const isInHint = own?.place === 'beside' && button;
  const hints = [
    isInHint,
    modifier !== null && !(isInHint && own.roll.modifier === modifier) && signed(modifier),
    own?.roll.circumstance && <RollMark circumstance={own.roll.circumstance} />,
    isOverridden(character, valueKey) && t`Changed by hand`,
  ].filter(Boolean);

  return (
    <Stat
      label={
        <ValueName pack={pack} valueKey={valueKey}>
          {shown.label}
        </ValueName>
      }
      value={isInValue || shown.value}
      hint={
        hints.length > 0
          ? hints.map((hint, index) => (
              <Fragment key={index}>
                {index > 0 && ' \u00b7 '}
                {hint}
              </Fragment>
            ))
          : undefined
      }
      action={
        isEditable && (
          <ValueEditor edit={field.edit} valueKey={valueKey} label={label} value={number} character={character} />
        )
      }
    />
  );
}

export function MonitorWidget({ field, label, source, pack }: WidgetProps) {
  const { t } = useLingui();
  const value = boundNumber(field.bind, source);
  const max = boundNumber(field.max, source);

  const shownLabel = (
    <ValueName pack={pack} valueKey={boundKey(field.bind)}>
      {label}
    </ValueName>
  );

  if (value === null || max === null) {
    return <Stat label={shownLabel} value={value ?? missingValue} />;
  }
  return (
    <ConditionMonitor
      label={label}
      shownLabel={shownLabel}
      value={value}
      max={max}
      valueLabel={t`${value} of ${max}`}
    />
  );
}
