import { useLingui } from '@lingui/react/macro';
import { CalendarPlus } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { fetchQuery, graphql, useRelayEnvironment } from 'react-relay';

import { Button, ButtonVariant, toast } from '@lorewyrm/design-system';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import { useErrorToast } from '../feedback/use-error-toast';
import { usePlatform } from '../platform/platform-context';
import type { calendarDownloadQuery } from './__generated__/calendarDownloadQuery.graphql';
import { calendarFileName } from './calendar-file-name';

type CalendarDownloadProps = { sessionId: string; title: string; onOutdated: () => void };

export function CalendarDownload({ sessionId, title, onOutdated }: CalendarDownloadProps) {
  const { t } = useLingui();
  const environment = useRelayEnvironment();
  const { files } = usePlatform();
  const showError = useErrorToast();
  const [isLoading, setIsLoading] = useState(false);

  const download = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await fetchQuery<calendarDownloadQuery>(
        environment,
        graphql`
          query calendarDownloadQuery($id: ID!) {
            node(id: $id) {
              ... on Session {
                calendarFile
              }
            }
          }
        `,
        { id: sessionId },
      ).toPromise();
      const content = data?.node?.calendarFile;
      if (!content) {
        toast({ title: t`${title} no longer has a date` });
        onOutdated();
        return;
      }
      await files.save({ name: calendarFileName(title), content, type: 'text/calendar;charset=utf-8' });
    } catch (error) {
      showError(error);
    } finally {
      setIsLoading(false);
    }
  }, [environment, files, onOutdated, sessionId, showError, t, title]);

  const commands = useMemo(
    (): AppCommand[] => [
      {
        id: 'session.addToCalendar',
        title: t`Add session to calendar`,
        section: AppCommandSection.Page,
        effect: AppCommandEffect.Show,
        icon: <CalendarPlus aria-hidden />,
        parameters: noParameters,
        isAvailable: true,
        run: download,
      },
    ],
    [download, t],
  );
  useRegisterAppCommands(commands);

  return (
    <Button
      variant={ButtonVariant.Ghost}
      iconStart={<CalendarPlus aria-hidden />}
      disabled={isLoading}
      onClick={() => void download()}
    >
      {t`Add to calendar`}
    </Button>
  );
}
