import { useLingui } from '@lingui/react/macro';
import { Dices } from 'lucide-react';

import { Button, Field, Select } from '@lorewyrm/design-system';

import { useMeasures } from '../../measures/use-measures';
import { useLocalize } from '../../rule-engine/use-localize';
import { rollDice } from '../roll-dice';
import { findRow, type TableRow } from '../table-row';
import { ChoiceActions, ChoiceHint } from './choice-field.styled';
import type { ChoiceProps } from './choice-props';

export function TableChoice({ choice, choiceKey, selection, dispatch }: ChoiceProps<'table'>) {
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const { dice, rows } = choice;
  const resultId = selection?.options?.[0];
  const labelOf = ({ result }: TableRow) => (result.label ? measures.text(localize(result.label)) : result.id);
  const current = rows.find((row) => row.result.id === resultId);
  const result = current ? labelOf(current) : '';
  const rolls = selection?.rolls?.join(', ');
  const expression = dice.join(' + ');
  const results = [...new Map(rows.map((row) => [row.result.id, row])).values()];

  const roll = () => {
    const rolled = dice.map((die) => rollDice(die));
    const row = findRow(rows, rolled);
    dispatch({
      type: 'choose',
      key: choiceKey,
      selection: { rolls: rolled, options: row ? [row.result.id] : [] },
    });
  };

  return (
    <>
      <ChoiceActions>
        <Button iconStart={<Dices aria-hidden />} onClick={roll}>
          {rolls ? t`Roll ${expression} again` : t`Roll ${expression}`}
        </Button>
        <ChoiceHint role="status">
          {rolls ? (result ? t`Rolled ${rolls}: ${result}` : t`Rolled ${rolls}: no result`) : result}
        </ChoiceHint>
      </ChoiceActions>
      {choice.allowPick && (
        <Field label={t`Or pick a result`}>
          <Select
            value={resultId ?? ''}
            placeholder={t`Pick a result`}
            options={results.map((row) => ({ value: row.result.id, label: labelOf(row) }))}
            onValueChange={(id) => dispatch({ type: 'choose', key: choiceKey, selection: { options: [id] } })}
          />
        </Field>
      )}
    </>
  );
}
