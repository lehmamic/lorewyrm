import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';

import { SegmentedControl } from '@lorewyrm/design-system';

import { signed } from '../../character-sheet/signed';
import { shownPattern } from '../assign-numbers';
import type { ChoiceProps } from './choice-props';
import { NumberTargets } from './number-targets';

export function AssignChoice({
  choice,
  choiceKey,
  label,
  selection,
  state,
  character,
  pack,
  sheet,
  bonuses,
  dispatch,
}: ChoiceProps<'assign'>) {
  const { t } = useLingui();
  const assign = selection?.assign ?? {};
  const [chosen, setChosen] = useState<number>();
  const pattern = shownPattern(choice.patterns, chosen, assign);
  const format = choice.mode === 'set' ? String : signed;

  const change = (next: Record<string, number>) =>
    dispatch({
      type: 'choose',
      key: choiceKey,
      selection: Object.keys(next).length > 0 ? { assign: next } : null,
    });

  return (
    <>
      {choice.patterns.length > 1 && (
        <SegmentedControl
          aria-label={t`Distribution`}
          value={String(pattern)}
          options={choice.patterns.map((numbers, index) => ({
            value: String(index),
            label: numbers.map(format).join(' / '),
          }))}
          onValueChange={(value) => {
            setChosen(Number(value));
            change({});
          }}
        />
      )}
      <NumberTargets
        choiceKey={choiceKey}
        label={label}
        state={state}
        targets={choice.targets}
        numbers={choice.patterns[pattern] ?? []}
        assign={assign}
        character={character}
        pack={pack}
        sheet={sheet}
        isScore={choice.mode === 'set'}
        format={format}
        bonuses={bonuses}
        dispatch={dispatch}
        onChange={change}
      />
    </>
  );
}
