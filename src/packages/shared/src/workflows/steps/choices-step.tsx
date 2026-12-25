import { useLingui } from '@lingui/react/macro';

import { Text } from '@lorewyrm/design-system';

import { useFindEntry } from '../../rule-engine/use-find-entry';
import { ChoiceList } from '../choice-list';
import { choicesOfStep } from '../use-step-options';
import type { StepProps } from './step-props';

export function ChoicesStep({ workflow, step, state, options, issues, pack, pluginId, sheet, dispatch }: StepProps) {
  const { t } = useLingui();
  const find = useFindEntry(pack);
  const choices = choicesOfStep(workflow, step, options, state.character, find);

  if (choices.length === 0) {
    return <Text>{t`There is nothing to choose here.`}</Text>;
  }
  return (
    <ChoiceList
      choices={choices}
      states={options.states}
      issues={issues}
      character={state.character}
      pack={pack}
      pluginId={pluginId}
      sheet={sheet}
      dispatch={dispatch}
    />
  );
}
