import { Trans, useLingui } from '@lingui/react/macro';
import { Dices } from 'lucide-react';

import { Button, Field, Select } from '@lorewyrm/design-system';

import { optionTextOf } from '../../compendium/short-text';
import { EntryName } from '../../links/entry-name';
import { textParts } from '../../links/text-part';
import { useMeasures } from '../../measures/use-measures';
import { useLoadRuleEntries } from '../../rule-engine/rule-entries/use-load-rule-entries';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { useDice } from '../dice-context';
import { OptionCards } from '../option-cards';
import { optionView, withoutOwned } from '../option-view';
import { useKeptPicks } from '../step-inputs';
import { findRow, type TableRow } from '../table-row';
import { ChoiceActions, ChoiceHint } from './choice-field.styled';
import type { ChoiceProps } from './choice-props';

export function TableChoice({ choice, choiceKey, selection, state, owned, pack, dispatch }: ChoiceProps<'table'>) {
  const { t } = useLingui();
  const localize = useLocalize();
  const find = useFindEntry(pack);
  useLoadRuleEntries(choice.rows.map(({ result }) => result.id).filter((id) => id.includes(':')));
  const measures = useMeasures();
  const { dice, rows } = choice;
  const rollDice = useDice();
  const resultId = selection?.options?.[0];
  const labelOf = ({ result }: TableRow) => (result.label ? measures.text(localize(result.label)) : result.id);
  const current = rows.find((row) => row.result.id === resultId);
  const rolls = selection?.rolls?.join(', ');
  const expression = dice.join(' + ');
  const picked = resultId ? [resultId] : [];
  const kept = useKeptPicks()(choiceKey);
  const lockOf = ({ result }: TableRow) => optionView({ id: result.id }, { state, picked: [], kept }).lockedReason;
  const refused = selection?.rolls && !resultId ? findRow(rows, selection.rolls) : null;
  const results = withoutOwned(
    [...new Map(rows.map((row) => [row.result.id, row])).values()].map((row) => ({
      id: row.result.id,
      label: labelOf(row),
      entryId: find(row.result.id) ? row.result.id : undefined,
      description: textParts(optionTextOf(row.result, localize, measures.text)),
    })),
    owned,
    picked,
  ).map((option) => optionView(option, { state, picked, replaces: picked, kept }));
  const needsCards =
    results.some(({ description, group, lockedReason, confirm }) => description || group || lockedReason || confirm) ||
    results.some(({ id }) => state?.limits?.some((limit) => limit.options.includes(id)));
  const pick = (id: string) => dispatch({ type: 'choose', key: choiceKey, selection: { options: [id] } });

  const roll = () => {
    const rolled = dice.flatMap((die) => rollDice(die) ?? []);
    if (rolled.length < dice.length) {
      return;
    }
    const row = findRow(rows, rolled);
    dispatch({
      type: 'choose',
      key: choiceKey,
      selection: { rolls: rolled, options: row && !lockOf(row) ? [row.result.id] : [] },
    });
  };

  const statusText = () => {
    if (refused) {
      const result = labelOf(refused);
      return [t`Rolled ${rolls}: ${result} is not chosen.`, lockOf(refused)].filter(Boolean).join(' ');
    }
    const label = current ? labelOf(current) : '';
    const result =
      current && find(current.result.id) ? <EntryName entryId={current.result.id}>{label}</EntryName> : label;
    if (!rolls) {
      return result;
    }
    return current ? (
      <Trans>
        Rolled {rolls}: {result}
      </Trans>
    ) : (
      t`Rolled ${rolls}: no result`
    );
  };

  return (
    <>
      <ChoiceActions>
        <Button iconStart={<Dices aria-hidden />} onClick={roll}>
          {rolls ? t`Roll ${expression} again` : t`Roll ${expression}`}
        </Button>
        <ChoiceHint role="status">{statusText()}</ChoiceHint>
      </ChoiceActions>
      {choice.allowPick &&
        (needsCards ? (
          <>
            <ChoiceHint>{t`Or pick a result`}</ChoiceHint>
            <OptionCards label={t`Or pick a result`} options={results} value={resultId} onSelect={pick} />
          </>
        ) : (
          <Field label={t`Or pick a result`}>
            <Select
              value={resultId ?? ''}
              placeholder={t`Pick a result`}
              options={results.map(({ id, label }) => ({ value: id, label }))}
              onValueChange={pick}
            />
          </Field>
        ))}
    </>
  );
}
