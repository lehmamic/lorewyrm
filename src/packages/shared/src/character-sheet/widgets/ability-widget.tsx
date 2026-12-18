import { useLingui } from '@lingui/react/macro';

import { ProficiencyLevel, ProficiencyMark } from '@dm-tool/design-system';
import type { RollDescription } from '@dm-tool/system-api';

import { boundKey, boundNumber } from '../bind-value';
import { RollText } from '../sheet-field.styled';
import { signed } from '../signed';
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
  const levelNames: Record<ProficiencyLevel, string> = {
    none: t`not proficient`,
    half: t`half proficiency`,
    proficient: t`proficient`,
    expertise: t`expertise`,
  };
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
              <RollText>{roll.modifier === undefined ? roll.text : signed(roll.modifier)}</RollText>
            </AbilityRoll>
          ))}
        </AbilityRolls>
      )}
    </AbilityBlock>
  );
}
