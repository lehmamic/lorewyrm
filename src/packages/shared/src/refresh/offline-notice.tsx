import { useLingui } from '@lingui/react/macro';

import { ActivityPill, ActivityPillPlacement, Tone } from '@lorewyrm/design-system';

import { useRefresh } from './refresh-context';

export function OfflineNotice() {
  const { t } = useLingui();
  const { isOnline } = useRefresh();

  return (
    <ActivityPill
      label={isOnline ? null : t`Offline – data may be outdated`}
      tone={Tone.Warning}
      placement={ActivityPillPlacement.Bottom}
    />
  );
}
