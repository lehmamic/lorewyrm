import { useLingui } from '@lingui/react/macro';

import { Spinner } from '@lorewyrm/design-system';

import { useFindAddition } from '../../characters/additions-context';
import { useMeasures } from '../../measures/use-measures';
import { useLoadRuleEntries } from '../../rule-engine/rule-entries/use-load-rule-entries';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { KeyValues } from '../summary/key-values';
import { StepSummary } from '../summary/step-summary';
import { summaryEntryIds } from '../summary/summary-lines';
import { useOptionsByStep } from '../summary/use-options-by-step';
import { NameField } from './name-field';
import type { StepProps } from './step-props';

export function ReviewStep({
  workflow,
  steps,
  step,
  state,
  issues,
  asksForName,
  pack,
  pluginId,
  sheet,
  nameInputRef,
  openStep,
  dispatch,
}: StepProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const find = useFindEntry(pack);
  const findAddition = useFindAddition();
  const { character } = state;
  const additionOriginOf = (id: string) => findAddition(id)?.origin;
  const context = { workflow, character, pack, find, localize, measures, additionOriginOf };
  const shownSteps = steps.filter(({ kind }) => kind !== 'review');
  const optionsByStep = useOptionsByStep(
    pluginId,
    workflow.id,
    shownSteps.map(({ id }) => id),
    character,
  );
  useLoadRuleEntries(optionsByStep ? summaryEntryIds(shownSteps, optionsByStep, context) : []);

  return (
    <>
      {asksForName && <NameField state={state} issues={issues} nameInputRef={nameInputRef} dispatch={dispatch} />}
      {step.values && <KeyValues keys={step.values} character={character} pack={pack} sheet={sheet} />}
      {optionsByStep ? (
        shownSteps.map((shown) => (
          <StepSummary
            key={shown.id}
            step={shown}
            options={optionsByStep[shown.id]!}
            context={context}
            onChange={() => openStep(shown.id)}
          />
        ))
      ) : (
        <Spinner label={t`Loading your choices`} />
      )}
    </>
  );
}
