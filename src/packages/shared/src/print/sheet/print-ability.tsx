import { useLingui } from '@lingui/react/macro';

import { PrintMark, PrintMarkFill } from '@lorewyrm/design-system';
import type { PrintPart } from '@lorewyrm/plugin-api';

import { boundNumber } from '../../character-sheet/bind-value';
import { rollValue } from '../../character-sheet/roll-circumstance';
import { signed } from '../../character-sheet/signed';
import { useProficiencyNames } from '../../character-sheet/use-proficiency-names';
import {
  PrintAbilityMark,
  PrintAbilityModifier,
  PrintAbilityName,
  PrintAbilityNumber,
  PrintAbilityNumbers,
  PrintAbilityRoll,
  PrintAbilityRolls,
  PrintAbilityRoot,
  PrintAbilityScore,
  PrintAbilityValue,
} from './print-ability.styled';
import { PrintRollShort } from './print-circumstances';
import type { PrintSheetContent } from './print-content';

const fills = {
  none: PrintMarkFill.Empty,
  half: PrintMarkFill.Half,
  proficient: PrintMarkFill.Full,
  expertise: PrintMarkFill.Double,
};

export function PrintAbility({ part, content }: { part: PrintPart; content: PrintSheetContent }) {
  const { t } = useLingui();
  const { character, data } = content;
  const names = useProficiencyNames();
  const source = { character, stats: data.stats };
  const score = boundNumber(part.bind, source);
  const modifier = boundNumber(`${part.bind}Modifier`, source);
  const rolls = (part.rolls ?? []).flatMap((id) => data.rolls.find((roll) => roll.id === id) ?? []);

  return (
    <PrintAbilityRoot>
      <PrintAbilityNumbers>
        <PrintAbilityNumber>
          <PrintAbilityModifier>{modifier === null ? '' : signed(modifier)}</PrintAbilityModifier>
          {t`Modifier`}
        </PrintAbilityNumber>
        <PrintAbilityNumber>
          <PrintAbilityScore>{score}</PrintAbilityScore>
          {t`Score`}
        </PrintAbilityNumber>
      </PrintAbilityNumbers>
      <PrintAbilityRolls>
        {rolls.map((roll) => {
          const level = roll.proficiency ?? 'none';
          return (
            <PrintAbilityRoll key={roll.id} data-type={roll.type}>
              <PrintAbilityMark>
                <PrintMark fill={fills[level]} label={names[level]} />
              </PrintAbilityMark>
              <PrintAbilityValue>
                {rollValue(roll)}
                <PrintRollShort circumstance={roll.circumstance} />
              </PrintAbilityValue>
              <PrintAbilityName>{roll.type === 'save' ? t`Saving throw` : (roll.label ?? roll.id)}</PrintAbilityName>
            </PrintAbilityRoll>
          );
        })}
      </PrintAbilityRolls>
    </PrintAbilityRoot>
  );
}
