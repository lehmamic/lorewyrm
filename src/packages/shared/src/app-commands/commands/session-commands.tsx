import { useLingui } from '@lingui/react/macro';
import { CalendarPlus } from 'lucide-react';
import { useMemo } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { useCreateSession } from '../../sessions/use-create-session';
import { type AppCommand, AppCommandSection, noParameters } from '../app-command';
import { useRegisterAppCommands } from '../app-commands-context';
import type { sessionCommandsQuery } from './__generated__/sessionCommandsQuery.graphql';

export function SessionCommands({ campaignId }: { campaignId: string }) {
  const { t } = useLingui();
  const { createOnNextFreeDate } = useCreateSession(campaignId);
  const { campaign } = useLazyLoadQuery<sessionCommandsQuery>(
    graphql`
      query sessionCommandsQuery($id: ID!) {
        campaign(id: $id) {
          viewerCanEdit
        }
      }
    `,
    { id: campaignId },
    { fetchPolicy: 'store-or-network' },
  );
  const canEdit = campaign?.viewerCanEdit ?? false;

  const commands = useMemo(
    (): AppCommand[] => [
      {
        id: 'session.create',
        title: t`New session`,
        section: AppCommandSection.Create,
        icon: <CalendarPlus aria-hidden />,
        parameters: noParameters,
        isAvailable: canEdit,
        run: createOnNextFreeDate,
      },
    ],
    [canEdit, createOnNextFreeDate, t],
  );
  useRegisterAppCommands(commands);

  return null;
}
