import { useLingui } from '@lingui/react/macro';

import { type ProficiencyLevel, ProficiencyMark } from '@lorewyrm/design-system';
import type { RollDescription } from '@lorewyrm/plugin-api';

import { boundKey, boundNumber } from '../bind-value';
import { rollValue } from '../roll-circumstance';
import { RollMark } from '../roll-mark';
import { RollText } from '../sheet-field.styled';
import { signed } from '../signed';
import { useProficiencyNames } from '../use-proficiency-names';
import {
  AbilityBlock,
  AbilityHeader,
  AbilityModifier,
  AbilityName,
  AbilityNumbers,
  AbilityRoll,
  AbilityRollName,
  AbilityRolls,
  AbilityScore,
} from './ability-widget.styled';
import { isOverridden, ValueEditor } from './value-editor';
import { missingValue, type WidgetProps } from './widget-props';

export function AbilityWidget({ field, label, source, character, data }: WidgetProps) {
  const { t } = useLingui();
  const score = boundNumber(field.bind, source);
  const modifier = boundNumber(`${field.bind}Modifier`, source);
  const valueKey = boundKey(field.bind);
  const rolls = (field.rolls ?? []).flatMap((id) => data.rolls.find((roll) => roll.id === id) ?? []);
  const levelNames = useProficiencyNames();
  const nameOf = (roll: RollDescription) => (roll.type === 'save' ? t`Saving throw` : (roll.label ?? roll.id));

  return (
    <AbilityBlock role="group" aria-label={label}>
      <AbilityHeader>
        <AbilityName>{label}</AbilityName>
        <ValueEditor edit={field.edit} valueKey={valueKey} label={label} value={score} character={character} />
      </AbilityHeader>
      <AbilityNumbers>
        <AbilityModifier>{modifier === null ? missingValue : signed(modifier)}</AbilityModifier>
        <AbilityScore>
          {score === null ? missingValue : t`Score ${score}`}
          {isOverridden(character, valueKey) && ` · ${t`Changed by hand`}`}
        </AbilityScore>
      </AbilityNumbers>
      {rolls.length > 0 && (
        <AbilityRolls>
          {rolls.map((roll) => (
            <AbilityRoll key={roll.id} data-type={roll.type}>
              {roll.proficiency && (
                <ProficiencyMark level={roll.proficiency as ProficiencyLevel} label={levelNames[roll.proficiency]} />
              )}
              <AbilityRollName>{nameOf(roll)}</AbilityRollName>
              <RollMark circumstance={roll.circumstance} />
              <RollText>{rollValue(roll)}</RollText>
            </AbilityRoll>
          ))}
        </AbilityRolls>
      )}
    </AbilityBlock>
  );
}
