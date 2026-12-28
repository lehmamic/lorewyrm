import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { Field, VisuallyHidden } from '@lorewyrm/design-system';
import { type CharacterDraft, type PluginPack } from '@lorewyrm/plugin-api';

import { signed } from '../../character-sheet/signed';
import type { CharacterSheetData } from '../../character-sheet/use-character-sheet';
import { useLocalize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import type { OptionView } from '../option-view';
import { RecommendedMark } from '../recommended-mark';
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
  noteOf?: (target: string) => ReactNode;
  recommendedOf: (target: string) => OptionView['recommended'];
  bonuses: ScoreBonuses;
  // Without a control the tile only shows the base.
  children?: (target: string) => ReactNode;
};

export function ScoreCards(props: ScoreCardsProps) {
  const { targets, character, pack, sheet, noteOf, recommendedOf, bonuses, children } = props;
  const { t } = useLingui();
  const localize = useLocalize();
  // The sum waits for its sheet, so its parts and its total always belong together.
  const summed = sheet?.character ?? character;

  return (
    <ScoreGrid>
      {targets.map((target) => {
        const label = valueLabel(pack, target, localize);
        const base = bonuses.baseOf(target, summed);
        const gains = bonuses.gainsOf(target, summed);
        const total = base === undefined ? undefined : sheet?.stats.values[target];
        const modifier = base === undefined ? undefined : sheet?.stats.values[`${target}Modifier`];
        // False when the plugin counts something else into the total, then the parts are shown without a sum.
        const addsUp = base !== undefined && total === gains.reduce((found, { amount }) => found + amount, base);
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
                {bonuses.baseOf(target, character) ?? '–'}
              </ScoreBase>
            )}
            {modifier !== undefined && (
              <ScoreModifier>
                <VisuallyHidden>{t`Modifier`} </VisuallyHidden>
                {signed(modifier)}
              </ScoreModifier>
            )}
            <ScoreTotal $isLarge={modifier === undefined}>
              {addsUp && gains.length > 0 ? t`Score ${shownTotal} = ${sum}` : t`Score ${shownTotal}`}
            </ScoreTotal>
            {!addsUp && gains.length > 0 && <ScoreLine>{loose}</ScoreLine>}
            {bonuses.buttons(target)}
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
