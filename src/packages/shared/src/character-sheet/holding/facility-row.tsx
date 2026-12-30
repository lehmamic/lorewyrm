import { useLingui } from '@lingui/react/macro';
import { Construction, Maximize2, Replace, Trash2 } from 'lucide-react';

import {
  Badge,
  Button,
  ButtonVariant,
  ControlSize,
  IconButton,
  Progress,
  ProgressSize,
  Text,
  TextColor,
  TextElement,
  TextSize,
  Tone,
} from '@lorewyrm/design-system';
import type { HeldFacility } from '@lorewyrm/plugin-api';

import { EntryName } from '../../links/entry-name';
import {
  WorkActions,
  WorkDays,
  WorkHead,
  WorkItem,
  WorkName,
  WorkProgress,
  WorkTools,
} from '../crafting/crafting.styled';
import { isUnderConstruction } from './holding-state';
import type { HoldingTexts } from './use-holding-texts';

export type FacilityActions = {
  isFrozen: boolean;
  // Null when there is no larger size.
  onEnlarge: (() => void) | null;
  onReplace: (() => void) | null;
  onRemove: () => void;
};

type FacilityRowProps = {
  id: string;
  facility: HeldFacility;
  copy: string;
  texts: HoldingTexts;
  notes?: readonly string[];
  actions: FacilityActions | null;
};

export function FacilityRow({ id, facility, copy, texts, notes = [], actions }: FacilityRowProps) {
  const { t } = useLingui();
  const { entry, size, build, order } = facility;
  const isNew = isUnderConstruction(facility);

  return (
    <WorkItem data-facility={id}>
      <WorkHead>
        <WorkName>
          <EntryName entryId={entry}>{texts.entryName(entry)}</EntryName>
          <Text as={TextElement.Span} size={TextSize.Small} color={TextColor.Muted}>
            {texts.text(size.name)}
          </Text>
        </WorkName>
        {isNew ? (
          <Badge tone={Tone.Warning} icon={<Construction aria-hidden />}>
            {t`Under construction`}
          </Badge>
        ) : (
          !order && (
            <Text as={TextElement.Span} size={TextSize.Small} color={TextColor.Muted}>
              {t`No order`}
            </Text>
          )
        )}
      </WorkHead>
      {build && (
        <RunningDays
          label={isNew ? t`Construction` : t`Enlarging to ${texts.text(build.size.name)}`}
          copy={copy}
          days={build.days}
          done={build.done}
          texts={texts}
        />
      )}
      {order && (
        <RunningDays label={texts.text(order.name)} copy={copy} days={order.days} done={order.done} texts={texts} />
      )}
      {notes.map((note) => (
        <Text key={note} size={TextSize.Small} color={TextColor.Muted}>
          {note}
        </Text>
      ))}
      {actions && (
        <WorkActions>
          {actions.onEnlarge && (
            <Button
              variant={ButtonVariant.Secondary}
              size={ControlSize.Small}
              iconStart={<Maximize2 aria-hidden />}
              aria-label={t`Enlarge ${copy}`}
              disabled={actions.isFrozen}
              onClick={actions.onEnlarge}
            >
              {t`Enlarge`}
            </Button>
          )}
          <WorkTools>
            {actions.onReplace && (
              <IconButton
                label={t`Replace ${copy}`}
                icon={<Replace aria-hidden />}
                disabled={actions.isFrozen}
                onClick={actions.onReplace}
              />
            )}
            <IconButton
              label={t`Remove ${copy}`}
              icon={<Trash2 aria-hidden />}
              disabled={actions.isFrozen}
              onClick={actions.onRemove}
            />
          </WorkTools>
        </WorkActions>
      )}
    </WorkItem>
  );
}

type RunningDaysProps = { label: string; copy: string; days: number; done: number; texts: HoldingTexts };

function RunningDays({ label, copy, days, done, texts }: RunningDaysProps) {
  const progress = texts.progress(done, days);

  return (
    <WorkProgress>
      <WorkDays>
        <Text as={TextElement.Span} size={TextSize.Small}>
          {label}
        </Text>
        <Text as={TextElement.Span} size={TextSize.Small} color={TextColor.Muted}>
          {progress}
        </Text>
      </WorkDays>
      <Progress size={ProgressSize.Small} label={`${copy}: ${label}`} value={done} max={days} valueLabel={progress} />
    </WorkProgress>
  );
}
