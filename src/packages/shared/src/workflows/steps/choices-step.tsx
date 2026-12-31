import { useLingui } from '@lingui/react/macro';

import { Alert, Text, Tone } from '@lorewyrm/design-system';

import { useFindEntry } from '../../rule-engine/use-find-entry';
import { ChoiceList } from '../choice-list';
import { MissingBonusNotice } from '../missing-bonus-notice';
import { OwnedList } from '../owned-list';
import { choicesOfStep } from '../use-step-options';
import { useStepRows } from '../use-step-rows';
import { ChoiceRows } from './choice-rows';
import { LiveNotice } from './choices-step.styled';
import type { StepProps } from './step-props';

export function ChoicesStep(props: StepProps) {
  const { workflow, steps, step, state, options, issues, offered, pack, pluginId, sheet, openStep, dispatch } = props;
  const { t } = useLingui();
  const find = useFindEntry(pack);
  const choices = choicesOfStep(workflow, step, options, state.character, find);
  const { rows, loose, below, startsLoose: isLooseFirst } = useStepRows(props, choices, null);
  const shownBelow = new Set(below.flatMap(({ id, label }) => [id, label]));

  const names = props.fallenNames?.join(', ');
  // The live region stands there before its text, or a screen reader stays silent.
  const fallenNotice = (
    <LiveNotice role="status">
      {names && <Alert tone={Tone.Info} role="none" title={t`No longer yours: ${names}`} />}
    </LiveNotice>
  );
  if (choices.length === 0 && rows.length === 0) {
    return (
      <>
        {fallenNotice}
        <Text>{t`There is nothing to choose here.`}</Text>
      </>
    );
  }
  const looseList = (
    <ChoiceList
      workflow={workflow}
      choices={loose}
      offered={offered}
      states={options.states}
      issues={issues}
      character={state.character}
      pack={pack}
      pluginId={pluginId}
      sheet={sheet}
      shownBelow={shownBelow}
      dispatch={dispatch}
    />
  );
  // The plugin lists first what matters first.
  const startsLoose = !options.gains?.length && isLooseFirst;
  return (
    <>
      {fallenNotice}
      <MissingBonusNotice
        steps={steps}
        current={step}
        choices={choices}
        character={state.character}
        pack={pack}
        openStep={openStep}
      />
      {startsLoose && looseList}
      <ChoiceRows {...props} rows={rows} shownBelow={shownBelow} />
      {!startsLoose && looseList}
      <OwnedList owned={below} pack={pack} sheet={sheet} title={t`You also get`} />
    </>
  );
}
