import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import {
  Select,
  SettingRow,
  SettingsSection,
  SettingsSectionBody,
  Spinner,
  Switch,
  toast,
  Tone,
} from '@lorewyrm/design-system';

import { UpdateChannel } from '../../../preload/update-api';
import { UpdateStatusRow } from './update-status-row';
import { useUpdateState, useUpdateStore } from './update-store-context';

export function UpdateSettings() {
  const { t } = useLingui();
  const store = useUpdateStore();
  const { view } = useUpdateState();
  const automaticLabelId = useId();
  const channelLabelId = useId();

  if (!view) {
    return (
      <SettingsSection title={t`Updates`}>
        <SettingsSectionBody>
          <Spinner label={t`Loading`} />
        </SettingsSectionBody>
      </SettingsSection>
    );
  }

  const { version, isAvailable, isAutomatic, channel } = view;
  const save = (change: Promise<void>) => {
    change.catch(() => toast({ title: t`The settings could not be saved`, tone: Tone.Danger }));
  };

  if (!isAvailable) {
    return (
      <SettingsSection title={t`Updates`}>
        <SettingRow label={t`Version ${version}`} hint={t`Only the installed app for macOS updates itself.`} />
      </SettingsSection>
    );
  }

  return (
    <SettingsSection title={t`Updates`}>
      <UpdateStatusRow view={view} />
      <SettingRow
        label={t`Automatic updates`}
        hint={t`Looks for a new version every few hours and downloads it in the background.`}
        labelId={automaticLabelId}
      >
        <Switch
          aria-labelledby={automaticLabelId}
          checked={isAutomatic}
          onCheckedChange={(checked) => save(store.setAutomatic(checked))}
        />
      </SettingRow>
      <SettingRow label={t`Channel`} hint={t`Test versions come earlier and can have bugs.`} labelId={channelLabelId}>
        <Select
          aria-labelledby={channelLabelId}
          value={channel}
          onValueChange={(value) => save(store.setChannel(value as UpdateChannel))}
          options={[
            { value: UpdateChannel.Stable, label: t`Stable versions` },
            { value: UpdateChannel.Test, label: t`Test versions` },
          ]}
        />
      </SettingRow>
    </SettingsSection>
  );
}
