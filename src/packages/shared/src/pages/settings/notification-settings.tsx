import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import { SettingRow, SettingsSection, Switch } from '@lorewyrm/design-system';

import { useNotificationPreferences } from './use-notification-preferences';

export function NotificationSettings() {
  const { t } = useLingui();
  const { preferences, update } = useNotificationPreferences();
  const emailLabelId = useId();
  const whatsAppLabelId = useId();

  return (
    <SettingsSection
      title={t`Notifications`}
      description={t`Stored on this device until notifications are sent by the server.`}
    >
      <SettingRow label={t`Email summary`} hint={t`A summary before every session.`} labelId={emailLabelId}>
        <Switch
          aria-labelledby={emailLabelId}
          checked={preferences.sessionSummaryEmail}
          onCheckedChange={(checked) => update({ sessionSummaryEmail: checked })}
        />
      </SettingRow>
      <SettingRow
        label={t`WhatsApp group`}
        hint={t`Date polls, fixed dates and new session logs.`}
        labelId={whatsAppLabelId}
      >
        <Switch
          aria-labelledby={whatsAppLabelId}
          checked={preferences.whatsAppGroup}
          onCheckedChange={(checked) => update({ whatsAppGroup: checked })}
        />
      </SettingRow>
    </SettingsSection>
  );
}
