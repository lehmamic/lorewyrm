import type { LocalDateTime } from '@js-joda/core';
import { useLingui } from '@lingui/react/macro';
import { CalendarPlus, Pencil } from 'lucide-react';
import { useState } from 'react';
import { graphql, useFragment } from 'react-relay';

import { Button, ButtonVariant, ControlSize, Heading, HeadingSize, IconButton } from '@lorewyrm/design-system';

import { rhythmDraftOf, RhythmKind } from '../campaigns/rhythm-draft';
import { useRhythmSummary } from '../campaigns/use-rhythm-summary';
import { useDateFormat } from '../i18n/format-date';
import type { rhythmPanel_campaign$key } from './__generated__/rhythmPanel_campaign.graphql';
import { RhythmDialog } from './rhythm-dialog';
import { FreeDates, PanelHeader, PanelHint, PanelRoot } from './rhythm-panel.styled';

const visibleFreeDates = 4;

type RhythmPanelProps = {
  campaign: rhythmPanel_campaign$key;
  freeDates: readonly LocalDateTime[];
  isCreating: boolean;
  onCreate: (date: LocalDateTime) => void;
  onChanged: () => void;
};

export function RhythmPanel({ campaign: campaignRef, freeDates, isCreating, onCreate, onChanged }: RhythmPanelProps) {
  const { t } = useLingui();
  const { formatDateTime } = useDateFormat();
  const summarize = useRhythmSummary();
  const [isEditing, setIsEditing] = useState(false);
  const campaign = useFragment(
    graphql`
      fragment rhythmPanel_campaign on Campaign {
        id
        viewerCanEdit
        rhythm {
          kind
          slots {
            day
            time
            weeks
          }
        }
      }
    `,
    campaignRef,
  );
  const rhythm = rhythmDraftOf(campaign.rhythm);

  return (
    <PanelRoot aria-labelledby="rhythm-heading">
      <PanelHeader>
        <Heading level={2} size={HeadingSize.Small} id="rhythm-heading">
          {t`Rhythm`}
        </Heading>
        {campaign.viewerCanEdit && (
          <IconButton
            label={t`Change rhythm`}
            icon={<Pencil aria-hidden />}
            size={ControlSize.Small}
            onClick={() => setIsEditing(true)}
          />
        )}
      </PanelHeader>
      <PanelHint>{summarize(rhythm)}</PanelHint>
      {rhythm.kind !== RhythmKind.ByArrangement && freeDates.length > 0 && (
        <FreeDates aria-label={t`Next free dates`}>
          {freeDates.slice(0, visibleFreeDates).map((date) => {
            const text = formatDateTime(date);

            return (
              <li key={date.toString()}>
                {campaign.viewerCanEdit ? (
                  <Button
                    variant={ButtonVariant.Secondary}
                    size={ControlSize.Small}
                    iconStart={<CalendarPlus aria-hidden />}
                    aria-label={t`Plan a session on ${text}`}
                    disabled={isCreating}
                    onClick={() => onCreate(date)}
                  >
                    {text}
                  </Button>
                ) : (
                  <PanelHint>{text}</PanelHint>
                )}
              </li>
            );
          })}
        </FreeDates>
      )}
      {isEditing && (
        <RhythmDialog
          campaignId={campaign.id}
          rhythm={rhythm}
          onClose={() => setIsEditing(false)}
          onSaved={() => {
            setIsEditing(false);
            onChanged();
          }}
        />
      )}
    </PanelRoot>
  );
}
