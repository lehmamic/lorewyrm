import { useLingui } from '@lingui/react/macro';
import { Download, RefreshCw } from 'lucide-react';
import { useState } from 'react';

import { Alert, Button, ButtonVariant, SettingRow, SettingsSection, Tone } from '@lorewyrm/design-system';

import { InstallState } from '../service-worker/app-installation';
import { type InstallGuide, installGuideFor } from '../service-worker/install-guide';
import { RefusalDetail } from './app-settings.styled';
import { useAppInstallation, useAppUpdatesState, useInstallState } from './app-stores-context';
import { useReload } from './use-reload';

function useGuideText(): (guide: InstallGuide) => string {
  const { t } = useLingui();

  return (guide) =>
    ({
      ios: t`Open the share menu of the browser and choose “Add to Home Screen”.`,
      'mac-safari': t`In the menu bar choose File, then “Add to Dock”.`,
      android: t`Open the menu of the browser and choose “Install app” or “Add to Home screen”.`,
      chromium: t`Open the menu of the browser and choose to install this page as an app. If Lorewyrm is installed already, open it from there.`,
      other: t`This browser cannot install apps. Open Lorewyrm in Chrome, Edge or Safari.`,
    })[guide];
}

function InstallRow() {
  const { t } = useLingui();
  const installation = useAppInstallation();
  const state = useInstallState();
  const guideText = useGuideText();

  return (
    <SettingRow
      label={t`Install Lorewyrm`}
      hint={
        state === InstallState.Installed
          ? t`Lorewyrm is installed on this device.`
          : state === InstallState.Promptable
            ? t`Opens in its own window and starts faster.`
            : guideText(installGuideFor(window.navigator))
      }
    >
      {state === InstallState.Promptable && (
        <Button
          variant={ButtonVariant.Primary}
          iconStart={<Download aria-hidden />}
          onClick={() => void installation.prompt()}
        >
          {t`Install`}
        </Button>
      )}
    </SettingRow>
  );
}

function VersionRow() {
  const { t } = useLingui();
  const { isReady, isReloading } = useAppUpdatesState();
  const reload = useReload();
  const [refusal, setRefusal] = useState<string | null>(null);

  return (
    <>
      <SettingRow
        label={t`Version`}
        hint={
          <span role="status">
            {isReady ? t`A new version is ready.` : t`Lorewyrm looks for a new version by itself.`}
          </span>
        }
      >
        {isReady && (
          <Button
            variant={ButtonVariant.Primary}
            iconStart={<RefreshCw aria-hidden />}
            isLoading={isReloading}
            onClick={() => setRefusal(reload())}
          >
            {t`Reload`}
          </Button>
        )}
      </SettingRow>
      {refusal && (
        <RefusalDetail>
          <Alert tone={Tone.Warning} description={refusal} />
        </RefusalDetail>
      )}
    </>
  );
}

export function AppSettings() {
  const { t } = useLingui();
  const { isSupported } = useAppUpdatesState();

  return (
    <SettingsSection title={t`App`}>
      <InstallRow />
      {isSupported && <VersionRow />}
    </SettingsSection>
  );
}
