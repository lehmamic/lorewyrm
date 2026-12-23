import { useLingui } from '@lingui/react/macro';
import { HeartPlus, ShieldPlus, Swords } from 'lucide-react';
import { useRef, useState } from 'react';

import { Button, Field, HitPointBar, NumberInput, VisuallyHidden } from '@lorewyrm/design-system';

import { boundKey, boundNumber } from '../bind-value';
import { damaged, healed, type HitPoints, hitPointsOf, hitPointsPatch } from '../hit-points';
import { useIsSectionLabel } from '../section-label';
import { useSheetPlay } from '../sheet-play';
import { HitPointActions, HitPointButtons, HitPointPanel } from './hit-points-widget.styled';
import { ValueEditor } from './value-editor';
import type { WidgetProps } from './widget-props';

export function HitPointsWidget({ field, label, source, character }: WidgetProps) {
  const { t } = useLingui();
  const play = useSheetPlay();
  const isRepeated = useIsSectionLabel(label);
  const [amount, setAmount] = useState<number | null>(null);
  const key = boundKey(field.bind);
  const hitPoints = hitPointsOf(key, boundNumber(field.bind, source) ?? 0, character.play);
  const { max, used, temporary } = hitPoints;
  const current = max - used;
  const points = amount ?? 0;
  const amountRef = useRef<HTMLInputElement>(null);

  const apply = (next: HitPoints) => {
    play?.change(hitPointsPatch(next));
    setAmount(null);
  };

  const withAmount = (action: () => void) => () => (amount === null ? amountRef.current?.focus() : action());

  const status = temporary > 0 ? t`${current} of ${max}, ${temporary} temporary` : t`${current} of ${max}`;

  return (
    <HitPointPanel>
      <HitPointBar
        label={label}
        isLabelHidden={isRepeated}
        current={current}
        max={max}
        valueLabel={status}
        temporaryLabel={temporary > 0 ? t`+${temporary} temporary` : undefined}
        action={
          <ValueEditor
            edit={field.edit}
            valueKey={`${key}.max`}
            label={t`Maximum of ${label}`}
            value={max}
            character={character}
          />
        }
      />
      {play && (
        <HitPointActions>
          <VisuallyHidden role="status">
            {label}: {status}
          </VisuallyHidden>
          <Field label={t`Amount`}>
            <NumberInput
              ref={amountRef}
              value={amount}
              onValueChange={setAmount}
              min={0}
              decrementLabel={t`Less`}
              incrementLabel={t`More`}
            />
          </Field>
          <HitPointButtons>
            <Button onClick={withAmount(() => apply(damaged(hitPoints, points)))}>
              <Swords aria-hidden />
              {t`Damage`}
            </Button>
            <Button disabled={used === 0} onClick={withAmount(() => apply(healed(hitPoints, points)))}>
              <HeartPlus aria-hidden />
              {t`Heal`}
            </Button>
            <Button onClick={withAmount(() => apply({ ...hitPoints, temporary: points }))}>
              <ShieldPlus aria-hidden />
              {t`Set temporary`}
            </Button>
          </HitPointButtons>
        </HitPointActions>
      )}
    </HitPointPanel>
  );
}
