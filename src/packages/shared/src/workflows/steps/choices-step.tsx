import { useLingui } from '@lingui/react/macro';

import { Text } from '@lorewyrm/design-system';

import { useFindEntry } from '../../rule-engine/use-find-entry';
import { ChoiceList } from '../choice-list';
import { MissingBonusNotice } from '../missing-bonus-notice';
import { choicesOfStep } from '../use-step-options';
import type { StepProps } from './step-props';

export function ChoicesStep({ workflow, steps, step, state, options, issues, openStep, ...context }: StepProps) {
  const { pack, pluginId, sheet, dispatch } = context;
  const { t } = useLingui();
  const find = useFindEntry(pack);
  const choices = choicesOfStep(workflow, step, options, state.character, find);

  if (choices.length === 0) {
    return <Text>{t`There is nothing to choose here.`}</Text>;
  }
  return (
    <>
      <MissingBonusNotice
        steps={steps}
        current={step}
        choices={choices}
        character={state.character}
        pack={pack}
        openStep={openStep}
      />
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
    </>
  );
}
