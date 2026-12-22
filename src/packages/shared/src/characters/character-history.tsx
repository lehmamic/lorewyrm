import { useLingui } from '@lingui/react/macro';
import { graphql, useFragment } from 'react-relay';
import { Link } from 'react-router';

import { Heading, Text, TextColor, TextSize } from '@lorewyrm/design-system';

import { useDateFormat } from '../i18n/format-date';
import { PageSection } from '../pages/page';
import { type DateTimeWire, parseInstant, toZonedDateTime } from '../relay/scalars';
import { campaignPath } from '../routing/app-path';
import type { characterHistory_character$key } from './__generated__/characterHistory_character.graphql';
import { HistoryEntry, HistoryList } from './character-history.styled';
import { useCharacterLabels } from './use-character-labels';

export function CharacterHistory({ character: characterRef }: { character: characterHistory_character$key }) {
  const { t } = useLingui();
  const { formatDate } = useDateFormat();
  const { campaignName } = useCharacterLabels();
  const { assignments, origin } = useFragment(
    graphql`
      fragment characterHistory_character on Character {
        assignments {
          campaign {
            campaignId
            name
            viewerCanOpen
          }
          assignedAt
          endedAt
        }
        origin {
          campaign {
            name
          }
          transferredAt
        }
      }
    `,
    characterRef,
  );

  if (assignments.length === 0 && !origin) {
    return null;
  }

  const dayOf = (value: unknown) => formatDate(toZonedDateTime(parseInstant(value as DateTimeWire)).toLocalDate());

  return (
    <PageSection aria-labelledby="character-history">
      <Heading level={2} id="character-history">{t`Campaign history`}</Heading>
      {origin && (
        <Text size={TextSize.Small} color={TextColor.Muted}>
          {t`Copied from ${campaignName(origin.campaign.name)} on ${dayOf(origin.transferredAt)}`}
        </Text>
      )}
      <HistoryList>
        {assignments.toReversed().map(({ campaign, assignedAt, endedAt }) => (
          <HistoryEntry key={`${campaign.campaignId}:${String(assignedAt)}`}>
            {campaign.viewerCanOpen ? (
              <Link to={campaignPath(campaign.campaignId)}>{campaignName(campaign.name)}</Link>
            ) : (
              <span>{campaignName(campaign.name)}</span>
            )}
            <Text size={TextSize.Small} color={TextColor.Muted}>
              {endedAt ? t`${dayOf(assignedAt)} to ${dayOf(endedAt)}` : t`Since ${dayOf(assignedAt)}`}
            </Text>
          </HistoryEntry>
        ))}
      </HistoryList>
    </PageSection>
  );
}
