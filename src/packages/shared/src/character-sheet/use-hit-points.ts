import { useLingui } from '@lingui/react/macro';

import type { CharacterDraft, SheetField } from '@lorewyrm/plugin-api';

import { type BindSource, boundKey, boundNumber } from './bind-value';
import { hitPointsOf, hitPointsPatch } from './hit-points';
import { useSheetPlay } from './sheet-play';
import { useTemporaryChoice } from './use-temporary-choice';

type UseHitPointsProps = { field: SheetField; source: BindSource; character: CharacterDraft };

export function useHitPoints({ field, source, character }: UseHitPointsProps) {
  const { t } = useLingui();
  const play = useSheetPlay();
  const hitPoints = hitPointsOf(boundKey(field.bind), boundNumber(field.bind, source) ?? 0, character.play);
  const { key, max, used, temporary } = hitPoints;
  const current = max - used;
  const entry = useTemporaryChoice({
    temporary,
    apply: (change) => play?.changeCurrent((saved) => hitPointsPatch(change(hitPointsOf(key, max, saved)))),
  });

  return {
    hitPoints,
    current,
    status: temporary > 0 ? t`${current} of ${max}, ${temporary} temporary` : t`${current} of ${max}`,
    ...entry,
  };
}
