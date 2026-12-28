import { useLingui } from '@lingui/react/macro';

import { Text } from '@lorewyrm/design-system';

import { useFindEntry } from '../../rule-engine/use-find-entry';
import { ChoiceList } from '../choice-list';
import { MissingBonusNotice } from '../missing-bonus-notice';
import { choicesOfStep } from '../use-step-options';
import { useStepRows } from '../use-step-rows';
import { ChoiceRows } from './choice-rows';
import type { StepProps } from './step-props';

export function ChoicesStep(props: StepProps) {
  const { workflow, steps, step, state, options, issues, offered, pack, pluginId, sheet, openStep, dispatch } = props;
  const { t } = useLingui();
  const find = useFindEntry(pack);
  const choices = choicesOfStep(workflow, step, options, state.character, find);
  const { rows, loose, startsLoose: isLooseFirst } = useStepRows(props, choices, null);

  if (choices.length === 0 && rows.length === 0) {
    return <Text>{t`There is nothing to choose here.`}</Text>;
  }
  const looseList = (
    <ChoiceList
      choices={loose}
      offered={offered}
      states={options.states}
      issues={issues}
      character={state.character}
      pack={pack}
      pluginId={pluginId}
      sheet={sheet}
      dispatch={dispatch}
    />
  );
  // The plugin lists first what matters first.
  const startsLoose = !options.gains?.length && isLooseFirst;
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
      {startsLoose && looseList}
      <ChoiceRows {...props} rows={rows} />
      {!startsLoose && looseList}
    </>
  );
}
