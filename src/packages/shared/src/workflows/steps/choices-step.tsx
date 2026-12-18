import { useLingui } from '@lingui/react/macro';

import { Text } from '@dm-tool/design-system';

import { useFindEntry } from '../../rule-engine/use-find-entry';
import { ChoiceField } from '../choices/choice-field';
import { choiceError } from '../issues';
import { choicesOfStep } from '../use-step-options';
import type { StepProps } from './step-props';

export function ChoicesStep({ workflow, step, state, options, issues, pack, dispatch }: StepProps) {
  const { t } = useLingui();
  const find = useFindEntry(pack);
  const choices = choicesOfStep(workflow, step, options, state.character, find);

  if (choices.length === 0) {
    return <Text>{t`There is nothing to choose here.`}</Text>;
  }
  return choices.map((open) => (
    <ChoiceField
      key={open.key}
      open={open}
      error={choiceError(issues, open.key)}
      character={state.character}
      pack={pack}
      dispatch={dispatch}
    />
  ));
}
