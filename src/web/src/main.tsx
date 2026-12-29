import '@lorewyrm/design-system/tokens.css';

import { isServiceWorkerOn } from '../service-worker/switch';
import { AppInstallation } from './service-worker/app-installation';
import { AppUpdates } from './service-worker/app-updates';
import { keepWindowColor } from './service-worker/keep-window-color';

// Small on purpose: a version that crashes while it loads can still be replaced
const updates = new AppUpdates(window, isServiceWorkerOn && import.meta.env.PROD);
const installation = new AppInstallation(window);

void updates.start();
installation.start();
keepWindowColor(document);

void import('./start-app').then(({ startApp }) => startApp({ updates, installation }));
