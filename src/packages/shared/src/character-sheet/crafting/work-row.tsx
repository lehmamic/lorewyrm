import { useLingui } from '@lingui/react/macro';
import { CalendarPlus, Pencil, X } from 'lucide-react';

import {
  Button,
  ButtonVariant,
  ControlSize,
  IconButton,
  NumberInput,
  Progress,
  ProgressSize,
  Text,
  TextColor,
  TextElement,
  TextSize,
} from '@lorewyrm/design-system';
import { type CraftingWork, daysLeft } from '@lorewyrm/plugin-api';

import { EntryName } from '../../links/entry-name';
import {
  WorkActions,
  WorkDays,
  WorkHead,
  WorkHelpers,
  WorkItem,
  WorkName,
  WorkProgress,
  WorkTools,
} from './crafting.styled';
import type { useCraftingTexts } from './use-crafting-texts';

export type WorkRowActions = {
  // Set while the sheet is locked, with the id of the text that says why.
  lockedBy: string | undefined;
  onAddDay: () => void;
  onHelpers: (helpers: number) => void;
  onChangeTerms: (() => void) | null;
  onCancel: () => void;
};

type WorkRowProps = {
  id: string;
  work: CraftingWork;
  // Unique among the works, such as "Tar rope, 2 of 2".
  copy: string;
  name: string;
  entryId: string | null;
  texts: ReturnType<typeof useCraftingTexts>;
  actions: WorkRowActions | null;
};

export function WorkRow({ id, work, copy, name, entryId, texts, actions }: WorkRowProps) {
  const { t } = useLingui();
  const { days, done, quantity = 1 } = work;
  const helpers = Math.min(work.helpers ?? 0, work.pace?.length ?? 0);
  const progress = texts.progress(done, days);
  const left = texts.withHelpers(texts.daysLeft(daysLeft(work)), helpers);
  const paid = texts.price(work.cost);
  const lock = actions?.lockedBy;

  return (
    <WorkItem data-work={id}>
      <WorkHead>
        <WorkName>
          {entryId ? <EntryName entryId={entryId}>{name}</EntryName> : name}
          {quantity > 1 && <Text as={TextElement.Span} color={TextColor.Muted} numeric>{`×${quantity}`}</Text>}
        </WorkName>
        <Text as={TextElement.Span} size={TextSize.Small} color={TextColor.Muted} numeric>
          {t`Paid ${paid}`}
        </Text>
      </WorkHead>
      <WorkProgress>
        <Progress
          size={ProgressSize.Small}
          label={t`Progress of ${copy}`}
          value={done}
          max={days}
          valueLabel={progress}
        />
        <WorkDays>
          <Text as={TextElement.Span} size={TextSize.Small}>
            {progress}
          </Text>
          <Text as={TextElement.Span} size={TextSize.Small} color={TextColor.Muted}>
            {left}
          </Text>
        </WorkDays>
      </WorkProgress>
      {actions && (
        <WorkActions>
          <Button
            data-add-day
            variant={ButtonVariant.Secondary}
            size={ControlSize.Small}
            iconStart={<CalendarPlus aria-hidden />}
            aria-label={t`Add a day to ${copy}`}
            aria-describedby={lock}
            disabled={lock !== undefined}
            onClick={actions.onAddDay}
          >
            {t`Add a day`}
          </Button>
          {work.pace && (
            <WorkHelpers>
              <Text as={TextElement.Span} size={TextSize.Small} color={TextColor.Muted} aria-hidden>
                {t`Helpers`}
              </Text>
              <NumberInput
                aria-label={t`Helpers for ${copy}`}
                aria-describedby={lock}
                size={ControlSize.Small}
                value={helpers}
                min={0}
                max={work.pace.length}
                disabled={lock !== undefined}
                onValueChange={(next) => actions.onHelpers(Math.round(next ?? 0))}
                decrementLabel={t`One helper less for ${copy}`}
                incrementLabel={t`One helper more for ${copy}`}
              />
            </WorkHelpers>
          )}
          <WorkTools>
            {actions.onChangeTerms && (
              <IconButton
                data-change
                label={t`Change cost and time of ${copy}`}
                icon={<Pencil aria-hidden />}
                aria-describedby={lock}
                disabled={lock !== undefined}
                onClick={actions.onChangeTerms}
              />
            )}
            <IconButton
              label={t`Cancel crafting ${copy}`}
              icon={<X aria-hidden />}
              aria-describedby={lock}
              disabled={lock !== undefined}
              onClick={actions.onCancel}
            />
          </WorkTools>
        </WorkActions>
      )}
    </WorkItem>
  );
}
