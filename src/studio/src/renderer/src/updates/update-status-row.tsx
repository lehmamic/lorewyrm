import { useLingui } from '@lingui/react/macro';
import { Download, RefreshCw } from 'lucide-react';
import { useState } from 'react';

import { Alert, Button, ButtonVariant, Progress, SettingRow, toast, Tone } from '@lorewyrm/design-system';
import { parseInstant, useDateFormat } from '@lorewyrm/shared';

import { UpdateError, UpdateState, type UpdateView } from '../../../preload/update-api';
import { InstallUpdateButton } from './install-update-button';
import { StatusDetail } from './update-settings.styled';
import type { UpdateRefusal } from './update-store';
import { useUpdateStore } from './update-store-context';
import { useRefusalText } from './use-install-update';

function useStatusText(): (view: UpdateView) => string {
  const { t } = useLingui();

  return ({ status: { state, version = '' } }) => {
    switch (state) {
      case UpdateState.Checking:
        return t`Looking for updates…`;
      case UpdateState.None:
        return t`You have the newest version.`;
      case UpdateState.Available:
        return t`Version ${version} is available.`;
      case UpdateState.Downloading:
        return t`Version ${version} is being downloaded.`;
      case UpdateState.Ready:
        return t`Version ${version} is ready to install.`;
      default:
        return '';
    }
  };
}

function useErrorText(): (error: UpdateError) => string {
  const { t } = useLingui();

  return (error) => {
    switch (error) {
      case UpdateError.CheckFailed:
        return t`The search for updates did not work. Check your connection and try again.`;
      case UpdateError.DownloadFailed:
        return t`The download did not work. Try again later.`;
      default:
        return t`The update could not be installed. Try again later.`;
    }
  };
}

export function UpdateStatusRow({ view }: { view: UpdateView }) {
  const { t } = useLingui();
  const { formatInstant } = useDateFormat();
  const store = useUpdateStore();
  const statusText = useStatusText();
  const errorText = useErrorText();
  const refusalText = useRefusalText();
  const [refusal, setRefusal] = useState<UpdateRefusal | null>(null);
  const { version, lastCheck, status } = view;
  const { state, percent = 0, error } = status;
  const checkedAt = lastCheck && formatInstant(parseInstant(lastCheck));
  const run = (action: () => Promise<void>) => () => {
    action().catch(() => toast({ title: t`That did not work`, tone: Tone.Danger }));
  };

  return (
    <>
      <SettingRow
        label={t`Version ${version}`}
        hint={
          <>
            <span role="status">{statusText(view)}</span> {checkedAt && t`Last check: ${checkedAt}`}
          </>
        }
      >
        {state === UpdateState.Available && (
          <Button
            variant={ButtonVariant.Primary}
            iconStart={<Download aria-hidden />}
            onClick={run(() => store.download())}
          >
            {t`Download`}
          </Button>
        )}
        {state === UpdateState.Ready && <InstallUpdateButton onRefusal={setRefusal} />}
        {state !== UpdateState.Available && state !== UpdateState.Ready && state !== UpdateState.Downloading && (
          <Button
            iconStart={<RefreshCw aria-hidden />}
            isLoading={state === UpdateState.Checking}
            onClick={run(() => store.check())}
          >
            {t`Check for updates`}
          </Button>
        )}
      </SettingRow>
      {state === UpdateState.Downloading && (
        <StatusDetail>
          <Progress label={t`Download of the update`} value={percent} />
        </StatusDetail>
      )}
      {state === UpdateState.Ready && refusal && (
        <StatusDetail>
          <Alert tone={Tone.Warning} description={refusalText(refusal)} />
        </StatusDetail>
      )}
      {state === UpdateState.Error && error && (
        <StatusDetail>
          <Alert tone={Tone.Danger} description={errorText(error)} />
        </StatusDetail>
      )}
    </>
  );
}
