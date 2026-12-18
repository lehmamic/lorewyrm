import { useLingui } from '@lingui/react/macro';
import { HeartPlus, ShieldPlus, Swords } from 'lucide-react';
import { useRef, useState } from 'react';

import { Button, Field, HitPointBar, NumberInput, VisuallyHidden } from '@dm-tool/design-system';

import { boundKey, boundNumber } from '../bind-value';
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
  const temporaryKey = `${key}.temp`;
  const max = boundNumber(field.bind, source) ?? 0;
  const used = Math.min(max, character.play?.used?.[key] ?? 0);
  const temporary = character.play?.values?.[temporaryKey] ?? 0;
  const current = max - used;
  const points = amount ?? 0;
  const amountRef = useRef<HTMLInputElement>(null);

  const apply = (nextUsed: number, nextTemporary: number) => {
    play?.change({ used: { [key]: nextUsed || null }, values: { [temporaryKey]: nextTemporary || null } });
    setAmount(null);
  };
  const damage = () => {
    const absorbed = Math.min(temporary, points);
    apply(Math.min(max, used + points - absorbed), temporary - absorbed);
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
            <Button onClick={withAmount(damage)}>
              <Swords aria-hidden />
              {t`Damage`}
            </Button>
            <Button disabled={used === 0} onClick={withAmount(() => apply(Math.max(0, used - points), temporary))}>
              <HeartPlus aria-hidden />
              {t`Heal`}
            </Button>
            <Button onClick={withAmount(() => apply(used, points))}>
              <ShieldPlus aria-hidden />
              {t`Set temporary`}
            </Button>
          </HitPointButtons>
        </HitPointActions>
      )}
    </HitPointPanel>
  );
}
