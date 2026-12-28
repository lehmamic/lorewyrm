import { Trans, useLingui } from '@lingui/react/macro';
import { type Dispatch, type ReactNode, useId, useState } from 'react';

import { Button, ControlSize, SegmentedControl } from '@lorewyrm/design-system';
import type { CharacterDraft, PluginPack } from '@lorewyrm/plugin-api';

import { signed } from '../../character-sheet/signed';
import type { CharacterSheetData } from '../../character-sheet/use-character-sheet';
import { EntryName } from '../../links/entry-name';
import { PluginText } from '../../links/plugin-text';
import { useMeasures } from '../../measures/use-measures';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import { handOutNumber, onlyAssign, shownPattern } from '../assign-numbers';
import { measuredState } from '../measured-state';
import { lockedReasonOf, type OptionView, targetView } from '../option-view';
import { originOfChoice } from '../origin-of-choice';
import { OwnedList } from '../owned-list';
import type { ScoreGain } from '../score-equation';
import { useKeptPicks } from '../step-inputs';
import { targetNote } from '../target-note';
import type { useOptionConfirmation } from '../use-option-confirmation';
import type { WorkflowDraftAction } from '../workflow-draft';
import { ChoiceError, ChoiceExplanation, ChoiceHint, ChoiceLegend, ChoiceRoot } from './choice-field.styled';
import { ScoreBonusButtons, ScoreBonusOrigin, ScoreBonusRow, ScoreReason } from './score-cards.styled';
import type { TileBonus } from './tile-bonus';

export type ScoreBonusContext = {
  bonuses: readonly TileBonus[];
  character: CharacterDraft;
  pack: PluginPack;
  sheet: CharacterSheetData | null;
  dispatch: Dispatch<WorkflowDraftAction>;
  ask: ReturnType<typeof useOptionConfirmation>['ask'];
};

export type ScoreBonuses = {
  // What stands above the tiles.
  header: ReactNode;
  gains: (target: string) => ScoreGain[];
  recommended: (target: string) => OptionView['recommended'];
  buttons: (target: string, base: number | undefined) => ReactNode;
};

type ReasonedButtonsProps = {
  amounts: readonly number[];
  given: number | undefined;
  nameOf: (amount: number) => string;
  blockedOf: (amount: number) => string | undefined;
  note: ReactNode;
  onPress: (amount: number) => void;
};

function BonusButtons({ amounts, given, nameOf, blockedOf, note, onPress }: ReasonedButtonsProps) {
  const id = useId();
  const reasons = [...new Set(amounts.flatMap((amount) => blockedOf(amount) ?? []))];
  const hasNote = note !== undefined || reasons.length > 0;

  return (
    <>
      <ScoreBonusButtons>
        {amounts.map((amount) => {
          const isBlocked = blockedOf(amount) !== undefined;
          return (
            <Button
              key={amount}
              size={ControlSize.Large}
              aria-label={nameOf(amount)}
              aria-pressed={given === amount}
              aria-disabled={isBlocked || undefined}
              aria-describedby={hasNote ? id : undefined}
              onClick={() => !isBlocked && onPress(amount)}
            >
              {signed(amount)}
            </Button>
          );
        })}
      </ScoreBonusButtons>
      {hasNote && (
        <ScoreReason id={id}>
          {note}
          {reasons.join(' ')}
        </ScoreReason>
      )}
    </>
  );
}

export function useScoreBonuses(context: ScoreBonusContext): ScoreBonuses {
  const { bonuses, character, pack, sheet, dispatch, ask } = context;
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const find = useFindEntry(pack);
  const keptOf = useKeptPicks();
  const [chosen, setChosen] = useState<Record<string, number>>({});

  const shown = bonuses.map((bonus) => {
    const { key, choice } = bonus;
    const assign = character.choices[key]?.assign ?? {};
    const state = bonus.state && measuredState(bonus.state, measures.text);
    const owner = originOfChoice(key, find);
    const label = choice.label ? localize(choice.label) : choice.id;
    const picked = Object.keys(assign);
    const pattern = shownPattern(choice.patterns, chosen[key], assign);
    return {
      ...bonus,
      state,
      assign,
      owner,
      label,
      origin: owner ? localize(owner.name) : label,
      pattern,
      numbers: choice.patterns[pattern] ?? [],
      views: new Map(choice.targets.map((id) => [id, targetView(id, { state, picked, kept: keptOf(key) })])),
    };
  });

  const save = (key: string, assign: Record<string, number>) =>
    dispatch({ type: 'choose', key, selection: Object.keys(assign).length > 0 ? { assign } : null });

  const totalOf = (target: string) => sheet?.stats.values[target];
  const maxOf = (target: string) => pack.values?.[target]?.max;

  // Whether the target stays within its cap with the amount in the place of what the bonus gives it now.
  const fitsOn = (bonus: (typeof shown)[number], target: string, amount: number, base: number | undefined) => {
    const max = maxOf(target);
    const others = shown.reduce((sum, other) => sum + (other === bonus ? 0 : (other.assign[target] ?? 0)), base ?? 0);
    const total = totalOf(target);
    const without = total === undefined ? others : total - (bonus.assign[target] ?? 0);
    return max === undefined || without + amount <= max;
  };

  const header = shown.map((bonus) => {
    const { key, choice, state, assign, owner, origin, label, numbers, pattern, error } = bonus;
    const explanation = state?.description ?? (choice.description && measures.text(localize(choice.description)));
    const left = [...numbers];
    Object.values(assign).forEach((value) => {
      const at = left.indexOf(value);
      if (at >= 0) {
        left.splice(at, 1);
      }
    });
    const open = left.map(signed).join(', ');
    const choosePattern = (index: number) => {
      const targets = choice.targets.filter((target) => {
        const view = bonus.views.get(target)!;
        return (
          !lockedReasonOf(view.status) &&
          (choice.patterns[index] ?? []).every((amount) => fitsOn(bonus, target, amount, undefined))
        );
      });
      const only = onlyAssign(targets, choice.patterns[index] ?? []);
      const confirm = only && targets.map((target) => bonus.views.get(target)!.confirm).find(Boolean);
      ask(confirm ?? undefined, () => {
        setChosen((current) => ({ ...current, [key]: index }));
        save(key, only ?? {});
      });
    };

    return (
      <ChoiceRoot key={key}>
        <ChoiceLegend>{label}</ChoiceLegend>
        {owner && origin !== label && (
          <ChoiceHint>
            <Trans>
              From <EntryName entryId={owner.id}>{origin}</EntryName>
            </Trans>
          </ChoiceHint>
        )}
        {explanation && (
          <ChoiceExplanation>
            <PluginText self={owner?.id}>{explanation}</PluginText>
          </ChoiceExplanation>
        )}
        {error && <ChoiceError role="alert">{error}</ChoiceError>}
        <OwnedList owned={state?.owned ?? []} pack={pack} sheet={sheet} />
        {choice.patterns.length > 1 && (
          <SegmentedControl
            aria-label={t`Distribution`}
            value={String(pattern)}
            options={choice.patterns.map((amounts, index) => ({
              value: String(index),
              label: amounts.map(signed).join(' / '),
            }))}
            onValueChange={(value) => choosePattern(Number(value))}
          />
        )}
        <ChoiceHint aria-live="polite">
          {left.length > 0 ? t`Still to hand out: ${open}` : t`All handed out`}
        </ChoiceHint>
      </ChoiceRoot>
    );
  });

  const buttons = (target: string, base: number | undefined) =>
    shown
      .filter(({ views }) => views.has(target))
      .map((bonus) => {
        const { key, assign, numbers, origin, views } = bonus;
        const view = views.get(target)!;
        const label = valueLabel(pack, target, localize);
        const given = assign[target];
        const locked = lockedReasonOf(view.status);
        const max = maxOf(target);
        return (
          <ScoreBonusRow key={key}>
            {bonuses.length > 1 && <ScoreBonusOrigin>{origin}</ScoreBonusOrigin>}
            <BonusButtons
              amounts={[...new Set(numbers)].sort((left, right) => right - left)}
              given={given}
              nameOf={(amount) => {
                const shownAmount = signed(amount);
                return t`${shownAmount} ${label} from ${origin}`;
              }}
              blockedOf={(amount) => {
                if (given === amount) {
                  return undefined;
                }
                return locked ?? (fitsOn(bonus, target, amount, base) ? undefined : t`Not above ${max}`);
              }}
              note={targetNote({ ...view, status: { kind: 'open' } })}
              onPress={(amount) =>
                ask(given === amount ? undefined : view.confirm, () =>
                  save(
                    key,
                    handOutNumber(assign, numbers, target, amount, (former, value) =>
                      fitsOn(bonus, former, value, undefined),
                    ),
                  ),
                )
              }
            />
          </ScoreBonusRow>
        );
      });

  return {
    header,
    buttons,
    gains: (target) =>
      shown.flatMap(({ key, origin, assign }) => (assign[target] ? [{ key, origin, amount: assign[target] }] : [])),
    recommended: (target) => shown.map(({ views }) => views.get(target)?.recommended).find(Boolean),
  };
}
