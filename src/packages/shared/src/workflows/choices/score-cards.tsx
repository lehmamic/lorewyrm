import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { Field, VisuallyHidden } from '@lorewyrm/design-system';
import { type CharacterDraft, type PluginPack, traceEntries } from '@lorewyrm/plugin-api';

import { signed } from '../../character-sheet/signed';
import type { CharacterSheetData } from '../../character-sheet/use-character-sheet';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import { ScoreBonus, ScoreCard, ScoreGrid, ScoreModifier, ScoreTotal, ScoreTotals } from './score-cards.styled';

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
  isAssigned: (target: string) => boolean;
  noteOf?: (target: string) => ReactNode;
  children: (target: string) => ReactNode;
};

export function ScoreCards({ targets, character, pack, sheet, isAssigned, noteOf, children }: ScoreCardsProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const bonuses = traceEntries(character, useFindEntry(pack)).flatMap(({ entry, choices }) =>
    choices.flatMap(({ key, choice }) =>
      entry && choice.type === 'assign' && choice.mode !== 'set'
        ? [{ key, name: localize(entry.name), assign: character.choices[key]?.assign ?? {} }]
        : [],
    ),
  );

  return (
    <ScoreGrid>
      {targets.map((target) => {
        const total = isAssigned(target) ? sheet?.stats.values[target] : undefined;
        const modifier = isAssigned(target) ? sheet?.stats.values[`${target}Modifier`] : undefined;
        const gained = bonuses.flatMap(({ key, name, assign }) =>
          assign[target] ? [{ key, text: `${signed(assign[target])} ${name}` }] : [],
        );
        return (
          <ScoreCard key={target}>
            <Field label={valueLabel(pack, target, localize)} description={noteOf?.(target)}>
              {children(target)}
            </Field>
            <ScoreTotals>
              <ScoreTotal>
                <VisuallyHidden>{t`Total`} </VisuallyHidden>
                {total ?? '–'}
              </ScoreTotal>
              {modifier !== undefined && (
                <ScoreModifier>
                  <VisuallyHidden>{t`Modifier`} </VisuallyHidden>
                  {signed(modifier)}
                </ScoreModifier>
              )}
            </ScoreTotals>
            <ScoreBonus>{gained.length > 0 ? gained.map(({ text }) => text).join(', ') : t`No bonus`}</ScoreBonus>
          </ScoreCard>
        );
      })}
    </ScoreGrid>
  );
}
