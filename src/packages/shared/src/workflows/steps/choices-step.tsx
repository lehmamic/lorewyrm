import { useLingui } from '@lingui/react/macro';

import { Text } from '@lorewyrm/design-system';

import { useFindEntry } from '../../rule-engine/use-find-entry';
import { ChoiceList } from '../choice-list';
import { useStepRows } from '../use-step-rows';
import { choicesOfStep } from '../use-step-options';
import { ChoiceRows } from './choice-rows';
import type { StepProps } from './step-props';

export function ChoicesStep(props: StepProps) {
  const { workflow, step, state, options, issues, pack, pluginId, sheet, dispatch } = props;
  const { t } = useLingui();
  const find = useFindEntry(pack);
  const choices = choicesOfStep(workflow, step, options, state.character, find);
  const { rows, loose } = useStepRows(props, choices, null);

  if (choices.length === 0 && rows.length === 0) {
    return <Text>{t`There is nothing to choose here.`}</Text>;
  }
  return (
    <>
      <ChoiceRows {...props} rows={rows} />
      <ChoiceList
        choices={loose}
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
