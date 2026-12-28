import { Trans, useLingui } from '@lingui/react/macro';
import { type Dispatch, type ReactNode, useId } from 'react';

import { Button, ControlSize, SegmentedControl } from '@lorewyrm/design-system';
import type { CharacterDraft, OpenChoice, PluginPack } from '@lorewyrm/plugin-api';

import { signed } from '../../character-sheet/signed';
import type { CharacterSheetData } from '../../character-sheet/use-character-sheet';
import { EntryName } from '../../links/entry-name';
import { PluginText } from '../../links/plugin-text';
import { useMeasures } from '../../measures/use-measures';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import { assignAction, handOutNumber, onlyAssign } from '../assign-numbers';
import { measuredState } from '../measured-state';
import { joinedConfirm, lockedReasonOf, type OptionView, targetView } from '../option-view';
import { originOfChoice } from '../origin-of-choice';
import { OwnedList } from '../owned-list';
import { baseScore, gainsOn, staysWithin } from '../score-parts';
import { useKeptPicks } from '../step-inputs';
import { targetNote } from '../target-note';
import type { useOptionConfirmation } from '../use-option-confirmation';
import { useShownPatterns } from '../use-shown-patterns';
import type { WorkflowDraftAction } from '../workflow-draft';
import { ChoiceError, ChoiceExplanation, ChoiceHint, ChoiceLegend, ChoiceRoot } from './choice-field.styled';
import { ScoreBonusButtons, ScoreBonusOrigin, ScoreBonusRow, ScoreReason } from './score-cards.styled';
import type { TileBonus } from './tile-bonus';

export type ScoreBonusContext = {
  // The choice whose numbers the tiles show.
  base: OpenChoice;
  bonuses: readonly TileBonus[];
  character: CharacterDraft;
  pack: PluginPack;
  sheet: CharacterSheetData | null;
  dispatch: Dispatch<WorkflowDraftAction>;
  ask: ReturnType<typeof useOptionConfirmation>['ask'];
};

export type ScoreGain = { key: string; origin: string; amount: number };

export type ScoreBonuses = {
  // What stands above the tiles.
  header: ReactNode;
  baseOf: (target: string, character: CharacterDraft) => number | undefined;
  gainsOf: (target: string, character: CharacterDraft) => ScoreGain[];
  recommended: (target: string) => OptionView['recommended'];
  buttons: (target: string) => ReactNode;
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
  const { base, bonuses, character, pack, sheet, dispatch, ask } = context;
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const find = useFindEntry(pack);
  const keptOf = useKeptPicks();
  const assignOf = (key: string) => character.choices[key]?.assign ?? {};
  const { patternOf, showPattern } = useShownPatterns(
    bonuses.map(({ key, choice }) => ({ key, patterns: choice.patterns, assign: assignOf(key) })),
  );

  const shown = bonuses.map((bonus) => {
    const { key, choice } = bonus;
    const assign = assignOf(key);
    const state = bonus.state && measuredState(bonus.state, measures.text);
    const owner = originOfChoice(key, find);
    const label = choice.label ? localize(choice.label) : choice.id;
    const picked = Object.keys(assign);
    const pattern = patternOf(key);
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

  const save = (key: string, assign: Record<string, number>) => dispatch(assignAction(key, assign));
  const maxOf = (target: string) => pack.values?.[target]?.max;

  const fitsOn = (key: string, target: string, amount: number) =>
    staysWithin({ character, pack, bonuses, find }, target, baseScore(base, character, target), { key, amount });

  const originOf = (key: string) => {
    const owner = originOfChoice(key, find);
    return shown.find((bonus) => bonus.key === key)?.origin ?? (owner ? localize(owner.name) : key);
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
          !lockedReasonOf(view.status) && (choice.patterns[index] ?? []).every((amount) => fitsOn(key, target, amount))
        );
      });
      const only = onlyAssign(targets, choice.patterns[index] ?? []);
      const confirm = only ? joinedConfirm(targets.map((target) => bonus.views.get(target)!.confirm)) : undefined;
      ask(confirm, () => {
        showPattern(key, index);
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

  const buttons = (target: string) =>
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
                return locked ?? (fitsOn(key, target, amount) ? undefined : t`Not above ${max}`);
              }}
              note={targetNote({ ...view, status: { kind: 'open' } })}
              onPress={(amount) =>
                ask(given === amount ? undefined : view.confirm, () =>
                  save(
                    key,
                    handOutNumber(assign, numbers, target, amount, (former, value) => fitsOn(key, former, value)),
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
    baseOf: (target, from) => baseScore(base, from, target),
    gainsOf: (target, from) =>
      gainsOn(target, from, bonuses, find).map((gain) => ({ ...gain, origin: originOf(gain.key) })),
    recommended: (target) => shown.map(({ views }) => views.get(target)?.recommended).find(Boolean),
  };
}
