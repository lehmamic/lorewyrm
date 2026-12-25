import { type ProficiencyLevel, ProficiencyMark } from '@lorewyrm/design-system';

import { signed } from '../character-sheet/signed';
import { useProficiencyNames } from '../character-sheet/use-proficiency-names';
import { OptionBonusRoot } from './option-row.styled';
import type { StepOption } from './step-option';

export function OptionBonus({ option: { roll } }: { option: Pick<StepOption, 'roll'> }) {
  const levelNames = useProficiencyNames();

  if (!roll?.proficiency) {
    return null;
  }
  return (
    <OptionBonusRoot>
      <ProficiencyMark level={roll.proficiency as ProficiencyLevel} label={levelNames[roll.proficiency]} />
      {roll.modifier === undefined ? roll.text : signed(roll.modifier)}
    </OptionBonusRoot>
  );
}
