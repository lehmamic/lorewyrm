import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { Field, VisuallyHidden } from '@lorewyrm/design-system';
import { type CharacterDraft, type PluginPack, traceEntries } from '@lorewyrm/plugin-api';

import { signed } from '../../character-sheet/signed';
import type { CharacterSheetData } from '../../character-sheet/use-character-sheet';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import type { OptionView } from '../option-view';
import { RecommendedMark } from '../recommended-mark';
import { scoreEquation } from '../score-equation';
import type { ScoreBonuses } from './score-bonuses';
import {
  ScoreBase,
  ScoreCard,
  ScoreGrid,
  ScoreLine,
  ScoreMark,
  ScoreModifier,
  ScoreName,
  ScoreTotal,
} from './score-cards.styled';

export type ScoreTargets = {
  targets: readonly string[];
  character: CharacterDraft;
  pack: PluginPack;
  sheet: CharacterSheetData | null;
};

export function hasScoreCards(pack: PluginPack, targets: readonly string[]): boolean {
  const fields = pack.sheet?.sections.flatMap((section) => section.fields) ?? [];
  return targets.every((target) =>
    fields.some(({ widget, bind }) => widget === 'ability' && bind === `values.${target}`),
  );
}

type ScoreCardsProps = ScoreTargets & {
  baseOf: (target: string) => number | undefined;
  noteOf?: (target: string) => ReactNode;
  recommendedOf: (target: string) => OptionView['recommended'];
  bonuses: ScoreBonuses;
  // Without a control the tile only shows the base.
  children?: (target: string) => ReactNode;
};

export function ScoreCards(props: ScoreCardsProps) {
  const { targets, character, pack, sheet, baseOf, noteOf, recommendedOf, bonuses, children } = props;
  const { t } = useLingui();
  const localize = useLocalize();
  const others = traceEntries(character, useFindEntry(pack)).flatMap(({ entry, choices }) =>
    choices.flatMap(({ key, choice }) =>
      entry && choice.type === 'assign' && choice.mode !== 'set'
        ? [{ key, origin: localize(entry.name), assign: character.choices[key]?.assign ?? {} }]
        : [],
    ),
  );

  return (
    <ScoreGrid>
      {targets.map((target) => {
        const label = valueLabel(pack, target, localize);
        const base = baseOf(target);
        const onTile = bonuses.gains(target);
        const gains = [
          ...others.flatMap(({ key, origin, assign }) =>
            assign[target] && !onTile.some((gain) => gain.key === key) ? [{ key, origin, amount: assign[target] }] : [],
          ),
          ...onTile,
        ];
        const total = base === undefined ? undefined : sheet?.stats.values[target];
        const modifier = base === undefined ? undefined : sheet?.stats.values[`${target}Modifier`];
        const equation = scoreEquation(base, gains, total);
        const parts = gains.map(({ origin, amount }) => `${Math.abs(amount)} ${origin}`);
        const sum = [base, ...gains.map(({ amount }, index) => `${amount < 0 ? '−' : '+'} ${parts[index]}`)].join(' ');
        const shownTotal = total ?? '–';
        const loose = gains.map(({ origin, amount }) => `${signed(amount)} ${origin}`).join(', ');
        const recommended = recommendedOf(target) ?? bonuses.recommended(target);
        return (
          <ScoreCard key={target} role="group" aria-label={label}>
            {!children && <ScoreName>{label}</ScoreName>}
            {children ? (
              <Field label={label} description={noteOf?.(target)}>
                {children(target)}
              </Field>
            ) : (
              <ScoreBase>
                <VisuallyHidden>{t`Base`} </VisuallyHidden>
                {base ?? '–'}
              </ScoreBase>
            )}
            {modifier !== undefined && (
              <ScoreModifier>
                <VisuallyHidden>{t`Modifier`} </VisuallyHidden>
                {signed(modifier)}
              </ScoreModifier>
            )}
            <ScoreTotal $isLarge={modifier === undefined}>
              {equation.addsUp && gains.length > 0 ? t`Score ${shownTotal} = ${sum}` : t`Score ${shownTotal}`}
            </ScoreTotal>
            {!equation.addsUp && gains.length > 0 && <ScoreLine>{loose}</ScoreLine>}
            {bonuses.buttons(target, base)}
            {recommended && (
              <ScoreMark>
                <RecommendedMark pack={pack} from={recommended.from} />
              </ScoreMark>
            )}
          </ScoreCard>
        );
      })}
    </ScoreGrid>
  );
}
