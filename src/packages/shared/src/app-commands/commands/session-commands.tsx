import { LocalDateTime } from '@js-joda/core';
import { useLingui } from '@lingui/react/macro';
import { CalendarPlus, NotebookPen, Play } from 'lucide-react';
import { useMemo } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { useMatch, useNavigate } from 'react-router';

import { newSessionLogPath, sessionPattern, sessionRunPath } from '../../routing/app-path';
import { groupSessions } from '../../sessions/group-sessions';
import { useCreateSession } from '../../sessions/use-create-session';
import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-command';
import { useRegisterAppCommands } from '../app-commands-context';
import type { sessionCommandsQuery } from './__generated__/sessionCommandsQuery.graphql';

export function SessionCommands({ campaignId }: { campaignId: string }) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const openSessionId = useMatch(sessionPattern)?.params.sessionId;
  const { createOnNextFreeDate } = useCreateSession(campaignId);
  const { campaign } = useLazyLoadQuery<sessionCommandsQuery>(
    graphql`
      query sessionCommandsQuery($id: ID!) {
        campaign(id: $id) {
          viewerCanEdit
          sessions {
            id
            status
            date
          }
        }
      }
    `,
    { id: campaignId },
    { fetchPolicy: 'store-or-network' },
  );
  const canEdit = campaign?.viewerCanEdit ?? false;
  const sessions = campaign?.sessions;

  const commands = useMemo(
    (): AppCommand[] => [
      {
        id: 'session.create',
        title: t`New session`,
        section: AppCommandSection.Create,
        effect: AppCommandEffect.Change,
        icon: <CalendarPlus aria-hidden />,
        parameters: noParameters,
        isAvailable: canEdit,
        run: createOnNextFreeDate,
      },
      {
        id: 'session.run',
        title: t`Run session`,
        section: AppCommandSection.GoTo,
        effect: AppCommandEffect.Show,
        icon: <Play aria-hidden />,
        parameters: noParameters,
        isAvailable: canEdit && (sessions?.length ?? 0) > 0,
        run: () => {
          const { upcoming, past } = groupSessions(sessions ?? [], LocalDateTime.now());
          const session = sessions?.find(({ id }) => id === openSessionId) ?? upcoming[0] ?? past[0];

          return session && navigate(sessionRunPath(campaignId, session.id));
        },
      },
      {
        id: 'session.writeLog',
        title: t`Write session log`,
        section: AppCommandSection.GoTo,
        effect: AppCommandEffect.Show,
        icon: <NotebookPen aria-hidden />,
        parameters: noParameters,
        isAvailable: (sessions?.length ?? 0) > 0,
        run: () => {
          const { upcoming, past } = groupSessions(sessions ?? [], LocalDateTime.now());
          const session = sessions?.find(({ id }) => id === openSessionId) ?? past[0] ?? upcoming[0];

          return session && navigate(newSessionLogPath(campaignId, session.id));
        },
      },
    ],
    [campaignId, canEdit, createOnNextFreeDate, navigate, openSessionId, sessions, t],
  );
  useRegisterAppCommands(commands);

  return null;
}
