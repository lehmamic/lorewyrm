import { useLingui } from '@lingui/react/macro';
import { useRef, useState } from 'react';

import type { CharacterDraft, SheetField } from '@lorewyrm/plugin-api';

import { type BindSource, boundKey, boundNumber } from './bind-value';
import { damaged, healed, type HitPoints, hitPointsOf, hitPointsPatch } from './hit-points';
import { useSheetPlay } from './sheet-play';

type UseHitPointsProps = { field: SheetField; source: BindSource; character: CharacterDraft };

export function useHitPoints({ field, source, character }: UseHitPointsProps) {
  const { t } = useLingui();
  const play = useSheetPlay();
  const [amount, setAmount] = useState<number | null>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const hitPoints = hitPointsOf(boundKey(field.bind), boundNumber(field.bind, source) ?? 0, character.play);
  const { max, used, temporary } = hitPoints;
  const current = max - used;
  const points = amount ?? 0;

  const apply = (next: HitPoints) => {
    play?.change(hitPointsPatch(next));
    setAmount(null);
  };
  const withAmount = (action: () => void) => () => (amount === null ? amountRef.current?.focus() : action());

  return {
    hitPoints,
    current,
    status: temporary > 0 ? t`${current} of ${max}, ${temporary} temporary` : t`${current} of ${max}`,
    amount,
    setAmount,
    amountRef,
    damage: withAmount(() => apply(damaged(hitPoints, points))),
    heal: withAmount(() => apply(healed(hitPoints, points))),
    setTemporary: withAmount(() => apply({ ...hitPoints, temporary: points })),
  };
}
