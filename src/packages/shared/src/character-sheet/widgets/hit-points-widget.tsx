import { useLingui } from '@lingui/react/macro';
import { HeartPlus, ShieldPlus, Swords } from 'lucide-react';

import { Button, Field, HitPointBar, NumberInput, VisuallyHidden } from '@lorewyrm/design-system';

import { useIsSectionLabel } from '../section-label';
import { useSheetPlay } from '../sheet-play';
import { useHitPoints } from '../use-hit-points';
import { HitPointActions, HitPointButtons, HitPointPanel } from './hit-points-widget.styled';
import { ValueEditor } from './value-editor';
import type { WidgetProps } from './widget-props';

export function HitPointsWidget({ field, label, source, character }: WidgetProps) {
  const { t } = useLingui();
  const play = useSheetPlay();
  const isRepeated = useIsSectionLabel(label);
  const { hitPoints, current, status, amount, setAmount, amountRef, damage, heal, setTemporary } = useHitPoints({
    field,
    source,
    character,
  });
  const { key, max, used, temporary } = hitPoints;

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
            <Button onClick={damage}>
              <Swords aria-hidden />
              {t`Damage`}
            </Button>
            <Button disabled={used === 0} onClick={heal}>
              <HeartPlus aria-hidden />
              {t`Heal`}
            </Button>
            <Button onClick={setTemporary}>
              <ShieldPlus aria-hidden />
              {t`Set temporary`}
            </Button>
          </HitPointButtons>
        </HitPointActions>
      )}
    </HitPointPanel>
  );
}
