import { useLingui } from '@lingui/react/macro';

import { Avatar, AvatarSize, SettingRow, SettingsSection } from '@lorewyrm/design-system';

import { useSession } from '../../session/session-context';

export function ProfileSettings() {
  const { t } = useLingui();
  const { user } = useSession();

  return (
    <SettingsSection title={t`Profile`} description={t`Your name and email come from your Lorewyrm account.`}>
      <SettingRow label={t`Avatar`} hint={t`Generated from your initials.`}>
        <Avatar name={user.displayName} size={AvatarSize.Large} alt="" />
      </SettingRow>
      <SettingRow label={t`Display name`} hint={t`How your game master and group see you.`}>
        {user.displayName}
      </SettingRow>
      <SettingRow label={t`Email`} hint={t`Managed in your Lorewyrm account.`}>
        {user.email ?? t`Not provided`}
      </SettingRow>
    </SettingsSection>
  );
}
