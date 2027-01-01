import { useLingui } from '@lingui/react/macro';
import { HeartPlus, ShieldPlus, Swords } from 'lucide-react';

import { Button, Field, HitPointBar, NumberInput, VisuallyHidden } from '@lorewyrm/design-system';

import { NoteText } from '../../links/note-text';
import { ValueName } from '../../rule-engine/value-name';
import { useIsSectionLabel } from '../section-label';
import { useSheetPlay } from '../sheet-play';
import { TemporaryChoice } from '../temporary-choice';
import { useHitPoints } from '../use-hit-points';
import { HitPointActions, HitPointButtons, HitPointPanel } from './hit-points-widget.styled';
import { ResourceNote } from './resource-list-widget.styled';
import { ValueEditor } from './value-editor';
import type { WidgetProps } from './widget-props';

export function HitPointsWidget({ field, label, source, character, pack }: WidgetProps) {
  const { t } = useLingui();
  const play = useSheetPlay();
  const isRepeated = useIsSectionLabel(label);
  const { hitPoints, current, status, amount, setAmount, amountRef, choice, damage, heal, setTemporary } = useHitPoints(
    {
      field,
      source,
      character,
    },
  );
  const { key, max, used, temporary } = hitPoints;
  const note = source.stats.resources?.[key]?.note;

  return (
    <HitPointPanel>
      <HitPointBar
        label={label}
        shownLabel={
          <ValueName pack={pack} valueKey={key}>
            {label}
          </ValueName>
        }
        isLabelHidden={isRepeated}
        current={current}
        max={max}
        valueLabel={status}
        temporary={temporary > 0 ? { points: temporary, label: t`+${temporary} temporary` } : undefined}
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
      {note && (
        <ResourceNote>
          <NoteText note={note} />
        </ResourceNote>
      )}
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
          {choice && <TemporaryChoice choice={choice} />}
        </HitPointActions>
      )}
    </HitPointPanel>
  );
}
