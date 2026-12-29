import { Trans } from '@lingui/react/macro';
import { MonitorSmartphone } from 'lucide-react';

import type { SettingsExtension } from '@lorewyrm/shared';

import { AppSettings } from './app-settings';

export const appSettingsExtension: SettingsExtension = {
  id: 'app',
  label: <Trans>App</Trans>,
  icon: <MonitorSmartphone aria-hidden />,
  element: <AppSettings />,
};
