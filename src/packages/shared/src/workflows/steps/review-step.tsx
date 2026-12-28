import { useLingui } from '@lingui/react/macro';

import { Spinner } from '@lorewyrm/design-system';

import { usedEntries } from '../../character-sheet/sheet-content';
import { useFindAddition } from '../../characters/additions-context';
import { useMeasures } from '../../measures/use-measures';
import { useLoadRuleEntries } from '../../rule-engine/rule-entries/use-load-rule-entries';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { startingMoney } from '../equipment-blocks';
import { KeyValues } from '../summary/key-values';
import { received } from '../summary/received';
import { ReceivedSection } from '../summary/received-section';
import { StepSummary } from '../summary/step-summary';
import { summaryEntryIds } from '../summary/summary-lines';
import type { StepProps } from './step-props';

export function ReviewStep(props: StepProps) {
  const { workflow, steps, step, state, pack, sheet, openStep, optionsByStep, offered } = props;
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const find = useFindEntry(pack);
  const findAddition = useFindAddition();
  const { character } = state;
  const additionOriginOf = (id: string) => findAddition(id)?.origin;
  const context = { workflow, character, pack, find, localize, measures, additionOriginOf };
  const shownSteps = steps.filter(({ kind }) => kind !== 'review');
  useLoadRuleEntries([
    ...(optionsByStep ? summaryEntryIds(shownSteps, optionsByStep, context) : []),
    ...usedEntries(character, sheet, pack.entryViews),
  ]);
  const groups = sheet ? received(pack, { character, data: sheet, find }, localize) : [];
  const receivedIds = new Set(groups.flatMap(({ items }) => items.flatMap(({ entryId }) => entryId ?? [])));

  return (
    <>
      {step.values && <KeyValues keys={step.values} character={character} pack={pack} sheet={sheet} />}
      <ReceivedSection groups={groups} money={startingMoney(offered, character.choices)} find={find} />
      {optionsByStep ? (
        shownSteps.map((shown) => (
          <StepSummary
            key={shown.id}
            step={shown}
            options={optionsByStep[shown.id]!}
            context={context}
            receivedIds={receivedIds}
            onChange={() => openStep(shown.id)}
          />
        ))
      ) : (
        <Spinner label={t`Loading your choices`} />
      )}
    </>
  );
}
