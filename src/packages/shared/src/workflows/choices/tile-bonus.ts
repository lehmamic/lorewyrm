import type { ChoiceState, StepIssue, StepOptions } from '@lorewyrm/plugin-api';

import type { BonusChoice, ShownChoice } from '../bonus-choices';
import { choiceError } from '../issues';

export type TileBonus = BonusChoice & { state: ChoiceState | undefined; error: string | undefined };

export function tileBonuses(
  { bonuses }: ShownChoice,
  states: StepOptions['states'],
  issues: readonly StepIssue[],
): TileBonus[] | undefined {
  return bonuses?.map((bonus) => ({
    ...bonus,
    state: states?.[bonus.key],
    error: choiceError(issues, bonus.key),
  }));
}
