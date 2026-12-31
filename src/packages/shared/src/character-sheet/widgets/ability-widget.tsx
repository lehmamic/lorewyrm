import { useLingui } from '@lingui/react/macro';

import { type ProficiencyLevel, ProficiencyMark } from '@lorewyrm/design-system';
import type { RollDescription } from '@lorewyrm/plugin-api';

import { useLocale } from '../../i18n/locale-provider';
import { localizeDice } from '../../loot/dice-expression';
import { useMeasures } from '../../measures/use-measures';
import { useCanRoll } from '../../rolls/can-roll-context';
import { DescribedRoll } from '../../rolls/described-roll';
import { ValueName } from '../../rule-engine/value-name';
import { boundKey, boundNumber } from '../bind-value';
import { isImpossible, rollValue } from '../roll-circumstance';
import { RollMark } from '../roll-mark';
import { RollText } from '../sheet-field.styled';
import { signed } from '../signed';
import { useProficiencyNames } from '../use-proficiency-names';
import { valueRoll, withZeroBonus } from '../value-roll';
import {
  AbilityBlock,
  AbilityHeader,
  AbilityModifier,
  AbilityName,
  AbilityNumbers,
  AbilityRoll,
  AbilityRollEnd,
  AbilityRollName,
  AbilityRolls,
  AbilityRollStart,
  AbilityScore,
} from './ability-widget.styled';
import { isOverridden, ValueEditor } from './value-editor';
import { RowRollButton, ValueRollButton } from './value-roll.styled';
import { missingValue, type WidgetProps } from './widget-props';

export function AbilityWidget({ field, isDense, label, source, character, data, pack }: WidgetProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const canRoll = useCanRoll();
  const measures = useMeasures();
  const score = boundNumber(field.bind, source);
  const modifier = boundNumber(`${field.bind}Modifier`, source);
  const valueKey = boundKey(field.bind);
  const rolls = (field.rolls ?? []).flatMap((id) => data.rolls.find((roll) => roll.id === id) ?? []);
  const levelNames = useProficiencyNames();
  const nameOf = (roll: RollDescription) =>
    roll.type === 'save' ? t`Saving throw` : measures.text(roll.label ?? roll.id);
  const name = measures.text(label);
  const resultNameOf = (roll: RollDescription) => (roll.type === 'save' ? t`${name} saving throw` : nameOf(roll));
  const shownOf = (roll: RollDescription) => measures.text(rollValue(roll));
  const rowText = (roll: RollDescription) => <RollText>{localizeDice(shownOf(roll), locale)}</RollText>;
  const own = isDense ? null : valueRoll(field, data.rolls, modifier);
  const shownModifier = <AbilityModifier>{modifier === null ? missingValue : signed(modifier)}</AbilityModifier>;
  const ownButton = own && !isImpossible(own.roll.circumstance) && (
    <DescribedRoll
      roll={own.roll}
      label={own.roll.type === 'save' ? resultNameOf(own.roll) : t`${name} check`}
      shown={shownOf(own.roll)}
      as={ValueRollButton}
      nameDice={withZeroBonus(own.roll)}
      fallback={own.place === 'beside' && rowText(own.roll)}
    />
  );

  return (
    <AbilityBlock role="group" aria-label={label}>
      <AbilityHeader>
        <AbilityName>
          <ValueName pack={pack} valueKey={valueKey}>
            {label}
          </ValueName>
        </AbilityName>
        <ValueEditor edit={field.edit} valueKey={valueKey} label={label} value={score} character={character} />
      </AbilityHeader>
      <AbilityNumbers>
        {own?.place === 'value' && canRoll && ownButton ? (
          ownButton
        ) : (
          <>
            {shownModifier}
            {ownButton}
          </>
        )}
        {own && <RollMark circumstance={own.roll.circumstance} />}
        <AbilityScore>
          {score === null ? missingValue : t`Score ${score}`}
          {isOverridden(character, valueKey) && ` · ${t`Changed by hand`}`}
        </AbilityScore>
      </AbilityNumbers>
      {rolls.length > 0 && (
        <AbilityRolls>
          {rolls.map((roll) => (
            <AbilityRoll key={roll.id} data-type={roll.type} data-dense={isDense || undefined}>
              <AbilityRollStart>
                {roll.proficiency && (
                  <ProficiencyMark level={roll.proficiency as ProficiencyLevel} label={levelNames[roll.proficiency]} />
                )}
                <AbilityRollName>{nameOf(roll)}</AbilityRollName>
              </AbilityRollStart>
              <AbilityRollEnd>
                <RollMark circumstance={roll.circumstance} />
                {isDense ? (
                  rowText(roll)
                ) : (
                  <DescribedRoll
                    roll={roll}
                    label={resultNameOf(roll)}
                    shown={shownOf(roll)}
                    as={RowRollButton}
                    nameDice={withZeroBonus(roll)}
                    fallback={rowText(roll)}
                  />
                )}
              </AbilityRollEnd>
            </AbilityRoll>
          ))}
        </AbilityRolls>
      )}
    </AbilityBlock>
  );
}
