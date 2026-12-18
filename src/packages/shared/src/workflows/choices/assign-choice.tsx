import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';

import { SegmentedControl } from '@dm-tool/design-system';

import { patternOf } from '../assign-numbers';
import type { ChoiceProps } from './choice-props';
import { NumberTargets } from './number-targets';

function signed(value: number): string {
  return value < 0 ? `−${Math.abs(value)}` : `+${value}`;
}

export function AssignChoice({ choice, choiceKey, selection, pack, dispatch }: ChoiceProps<'assign'>) {
  const { t } = useLingui();
  const assign = selection?.assign ?? {};
  const [pattern, setPattern] = useState(() => patternOf(choice.patterns, assign));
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
            setPattern(Number(value));
            change({});
          }}
        />
      )}
      <NumberTargets
        targets={choice.targets}
        numbers={choice.patterns[pattern] ?? []}
        assign={assign}
        pack={pack}
        format={format}
        onChange={change}
      />
    </>
  );
}
