import { graphql, useFragment } from 'react-relay';

import { StatusDot, Tooltip } from '@lorewyrm/design-system';

import { useDateFormat } from '../i18n/format-date';
import { parseLocalDateTime } from '../relay/scalars';
import { campaignSessionsPath } from '../routing/app-path';
import type { sessionList_session$key } from './__generated__/sessionList_session.graphql';
import { SessionItems, SessionLink, SessionLinkMeta, SessionLinkText, SessionLinkTitle } from './session-list.styled';
import { sessionStatusTone } from './session-status';
import { useSessionLabels } from './use-session-labels';

type SessionListProps = {
  label: string;
  sessions: sessionList_session$key;
  activeId?: string | null;
  showCampaign?: boolean;
  search?: string;
};

export function SessionList({ label, sessions: sessionsRef, activeId, showCampaign, search }: SessionListProps) {
  const { formatDateTime } = useDateFormat();
  const { statusLabel, statusDescription } = useSessionLabels();
  const sessions = useFragment(
    graphql`
      fragment sessionList_session on Session @relay(plural: true) {
        id
        title
        status
        date
        campaign {
          campaignId
          name
        }
      }
    `,
    sessionsRef,
  );

  return (
    <SessionItems aria-label={label}>
      {sessions.map(({ id, title, status, date, campaign }) => (
        <li key={id}>
          <Tooltip content={statusDescription(status)} side="right">
            <SessionLink
              to={campaignSessionsPath(campaign.campaignId, id, search)}
              aria-current={id === activeId ? 'page' : undefined}
            >
              <StatusDot tone={sessionStatusTone(status)} />
              <SessionLinkText>
                <SessionLinkTitle>{title}</SessionLinkTitle>
                <SessionLinkMeta>
                  {[
                    statusLabel(status),
                    date ? formatDateTime(parseLocalDateTime(date)) : null,
                    showCampaign ? campaign.name : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </SessionLinkMeta>
              </SessionLinkText>
            </SessionLink>
          </Tooltip>
        </li>
      ))}
    </SessionItems>
  );
}
