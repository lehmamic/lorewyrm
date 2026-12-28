import { Trans, useLingui } from '@lingui/react/macro';
import { Dices } from 'lucide-react';

import { Button } from '@lorewyrm/design-system';

import { EntryName } from '../../links/entry-name';
import { textParts } from '../../links/text-part';
import { useMeasures } from '../../measures/use-measures';
import { useLoadRuleEntries } from '../../rule-engine/rule-entries/use-load-rule-entries';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { useDice } from '../dice-context';
import { isShownBelow } from '../fixed-owned';
import { OptionPicker } from '../option-picker';
import { lockedReasonOf, optionView } from '../option-view';
import { OwnedList } from '../owned-list';
import { useKeptPicks } from '../step-inputs';
import { findRow, type TableRow } from '../table-row';
import { ChoiceActions, ChoiceHint } from './choice-field.styled';
import type { ChoiceProps } from './choice-props';
import { fixedOptionText } from './fixed-option-text';

export function TableChoice(props: ChoiceProps<'table'>) {
  const { choice, choiceKey, selection, state, owned, shownBelow, pack, sheet, startsOpen, dispatch } = props;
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
  const lockOf = ({ result }: TableRow) => {
    const view = optionView({ id: result.id }, { state, picked: [], kept });
    if (view.status.kind !== 'taken') {
      return lockedReasonOf(view.status);
    }
    const origin = view.owned?.origin;
    return t`You already have this from ${origin}`;
  };
  const refused = selection?.rolls && !resultId ? findRow(rows, selection.rolls) : null;
  const results = [...new Map(rows.map((row) => [row.result.id, row])).values()].map((row) => {
    const entry = find(row.result.id);
    const own = fixedOptionText(row.result, entry, localize, measures.text);
    const data = {
      id: row.result.id,
      label: labelOf(row),
      entryId: entry ? row.result.id : undefined,
      description: textParts(own.short),
      more: own.more,
    };
    return optionView(data, { state, picked, replaces: picked, kept });
  });
  const listed = choice.allowPick ? results : [];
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
      <OwnedList
        owned={owned.filter((one) => !isShownBelow(one, shownBelow) && !listed.some(({ id }) => id === one.id))}
        pack={pack}
        sheet={sheet}
      />
      {choice.allowPick && (
        <>
          <ChoiceHint>{t`Or pick a result`}</ChoiceHint>
          <OptionPicker
            label={t`Or pick a result`}
            options={results}
            picked={picked}
            count={{ min: 1, max: 1 }}
            pack={pack}
            startsOpen={startsOpen}
            onChange={([id]) => id && pick(id)}
          />
        </>
      )}
    </>
  );
}
