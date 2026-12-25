import { useLingui } from '@lingui/react/macro';

import type { CharacterDraft, SheetField } from '@lorewyrm/plugin-api';

import { type BindSource, boundKey, boundNumber } from './bind-value';
import { useSheetPlay } from './sheet-play';

type UseExperienceProps = { field: SheetField; source: BindSource; character: CharacterDraft };

export function useExperience({ field, source, character }: UseExperienceProps) {
  const { i18n } = useLingui();
  const play = useSheetPlay();
  const key = boundKey(field.bind);
  const level = boundNumber('values.level', source) ?? character.level ?? 1;
  const points = boundNumber(field.bind, source) ?? 0;
  const start = boundNumber(`${field.bind}.current`, source) ?? 0;
  const next = boundNumber(field.max, source);

  return {
    level,
    points,
    start,
    next: next ?? 0,
    hasNext: next !== null && next > start,
    reached: i18n.number(points),
    needed: i18n.number(next ?? 0),
    add: play && ((added: number) => play.change({ values: { [key]: Math.max(0, points + added) || null } })),
  };
}
