import type { ReactNode } from 'react';

import type { RollDescription } from '@lorewyrm/plugin-api';

import { ValueName } from '../../rule-engine/value-name';
import { boundKey } from '../bind-value';
import { isImpossible } from '../roll-circumstance';
import { RollMark } from '../roll-mark';
import { RollList, RollOutcome, RollRow, RollText } from '../sheet-field.styled';
import { Labelled } from './labelled';
import { missingValue, type WidgetProps } from './widget-props';

function RollLine({ roll, label, isDense }: { roll: RollDescription; label: ReactNode; isDense?: boolean }) {
  return (
    <RollRow $isDense={isDense}>
      <span>{label}</span>
      <RollOutcome>
        <RollMark circumstance={roll.circumstance} />
        <RollText>{isImpossible(roll.circumstance) ? missingValue : roll.text}</RollText>
      </RollOutcome>
    </RollRow>
  );
}

export function RollWidget({ field, isDense, label, data, localize, pack }: WidgetProps) {
  if (field.roll) {
    const roll = data.rolls.find((candidate) => candidate.id === field.roll);
    const name = field.label ? localize(field.label) : (roll?.label ?? label);
    return (
      <RollLine
        roll={roll ?? { id: field.roll, type: 'check', text: missingValue }}
        label={
          <ValueName pack={pack} valueKey={boundKey(field.bind)}>
            {name}
          </ValueName>
        }
        isDense={isDense}
      />
    );
  }
  return (
    <Labelled label={label}>
      <RollList>
        {data.rolls.map((roll) => (
          <li key={roll.id}>
            <RollLine roll={roll} label={roll.label ?? roll.id} />
          </li>
        ))}
      </RollList>
    </Labelled>
  );
}
