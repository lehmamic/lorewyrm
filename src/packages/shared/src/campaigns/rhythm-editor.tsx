import { useLingui } from '@lingui/react/macro';
import { Plus, Trash2 } from 'lucide-react';

import {
  Button,
  ButtonVariant,
  ControlSize,
  IconButton,
  SegmentedControl,
  Select,
  TimePicker,
  ToggleChipGroup,
  ToggleChipGroupItem,
} from '@lorewyrm/design-system';

import { useLocale } from '../i18n/locale-provider';
import {
  maxRhythmSlots,
  MonthWeek,
  monthWeeks,
  newRhythmSlot,
  type RhythmDraft,
  RhythmKind,
  type RhythmSlotDraft,
  Weekday,
  weekdays,
} from './rhythm-draft';
import { RhythmEditorRoot, RhythmSlotDay, RhythmSlotRow, RhythmSlotTime, RhythmSummary } from './rhythm-editor.styled';
import { useRhythmSummary } from './use-rhythm-summary';

type RhythmEditorProps = {
  value: RhythmDraft;
  onChange: (value: RhythmDraft) => void;
};

export function RhythmEditor({ value, onChange }: RhythmEditorProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const summarize = useRhythmSummary();

  const dayLabels: Record<Weekday, string> = {
    MONDAY: t`Monday`,
    TUESDAY: t`Tuesday`,
    WEDNESDAY: t`Wednesday`,
    THURSDAY: t`Thursday`,
    FRIDAY: t`Friday`,
    SATURDAY: t`Saturday`,
    SUNDAY: t`Sunday`,
  };
  const weekLabels: Record<MonthWeek, string> = {
    FIRST: t`1st`,
    SECOND: t`2nd`,
    THIRD: t`3rd`,
    FOURTH: t`4th`,
    LAST: t`Last`,
  };

  const changeKind = (kind: RhythmKind) =>
    onChange({
      kind,
      slots: kind === RhythmKind.ByArrangement ? [] : value.slots.length > 0 ? value.slots : [newRhythmSlot()],
    });

  const changeSlot = (index: number, slot: RhythmSlotDraft) =>
    onChange({ ...value, slots: value.slots.map((current, position) => (position === index ? slot : current)) });

  const removeSlot = (index: number) =>
    onChange({ ...value, slots: value.slots.filter((_, position) => position !== index) });

  return (
    <RhythmEditorRoot>
      <SegmentedControl
        aria-label={t`Rhythm`}
        value={value.kind}
        onValueChange={(kind) => changeKind(kind as RhythmKind)}
        options={[
          { value: RhythmKind.ByArrangement, label: t`By arrangement` },
          { value: RhythmKind.Weekly, label: t`Weekly` },
          { value: RhythmKind.Monthly, label: t`Monthly` },
        ]}
      />

      {value.kind !== RhythmKind.ByArrangement &&
        value.slots.map((slot, index) => (
          <RhythmSlotRow key={index} role="group" aria-label={t`Slot ${index + 1}`}>
            <RhythmSlotDay>
              <Select
                aria-label={t`Day`}
                value={slot.day}
                onValueChange={(day) => changeSlot(index, { ...slot, day: day as Weekday })}
                options={weekdays.map((day) => ({ value: day, label: dayLabels[day] }))}
              />
            </RhythmSlotDay>
            <RhythmSlotTime>
              <TimePicker
                aria-label={t`Time`}
                value={slot.time}
                onChange={(time) => changeSlot(index, { ...slot, time })}
                placeholder={t`Time`}
                hoursLabel={t`Hours`}
                minutesLabel={t`Minutes`}
                timeInputLabel={t`Time`}
                minuteStep={15}
                locale={locale}
              />
            </RhythmSlotTime>
            {value.kind === RhythmKind.Monthly && (
              <ToggleChipGroup
                aria-label={t`Weeks of the month`}
                value={slot.weeks}
                onValueChange={(weeks) => changeSlot(index, { ...slot, weeks: weeks as MonthWeek[] })}
              >
                {monthWeeks.map((week) => (
                  <ToggleChipGroupItem key={week} value={week}>
                    {weekLabels[week]}
                  </ToggleChipGroupItem>
                ))}
              </ToggleChipGroup>
            )}
            {value.slots.length > 1 && (
              <IconButton
                label={t`Remove slot`}
                icon={<Trash2 />}
                variant={ButtonVariant.Ghost}
                size={ControlSize.Small}
                onClick={() => removeSlot(index)}
              />
            )}
          </RhythmSlotRow>
        ))}

      {value.kind !== RhythmKind.ByArrangement && value.slots.length < maxRhythmSlots && (
        <div>
          <Button
            size={ControlSize.Small}
            variant={ButtonVariant.Ghost}
            iconStart={<Plus aria-hidden />}
            onClick={() => onChange({ ...value, slots: [...value.slots, newRhythmSlot()] })}
          >
            {t`Add another time`}
          </Button>
        </div>
      )}

      <RhythmSummary aria-live="polite">{summarize(value)}</RhythmSummary>
    </RhythmEditorRoot>
  );
}
