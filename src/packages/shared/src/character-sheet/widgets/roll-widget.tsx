import type { RollDescription } from '@lorewyrm/plugin-api';

import { isImpossible } from '../roll-circumstance';
import { RollMark } from '../roll-mark';
import { RollList, RollOutcome, RollRow, RollText } from '../sheet-field.styled';
import { Labelled } from './labelled';
import { missingValue, type WidgetProps } from './widget-props';

function RollLine({ roll, label, isDense }: { roll: RollDescription; label: string; isDense?: boolean }) {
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

export function RollWidget({ field, isDense, label, data, localize }: WidgetProps) {
  if (field.roll) {
    const roll = data.rolls.find((candidate) => candidate.id === field.roll);
    const name = field.label ? localize(field.label) : (roll?.label ?? label);
    return (
      <RollLine roll={roll ?? { id: field.roll, type: 'check', text: missingValue }} label={name} isDense={isDense} />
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
