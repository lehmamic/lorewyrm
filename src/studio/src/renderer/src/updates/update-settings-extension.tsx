import { Trans } from '@lingui/react/macro';
import { RefreshCw } from 'lucide-react';

import type { SettingsExtension } from '@lorewyrm/shared';

import { UpdateSettings } from './update-settings';
import { updateSettingsId } from './update-settings-id';

export const updateSettingsExtension: SettingsExtension = {
  id: updateSettingsId,
  label: <Trans>Updates</Trans>,
  icon: <RefreshCw aria-hidden />,
  element: <UpdateSettings />,
};
