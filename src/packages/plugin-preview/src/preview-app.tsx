import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';

import { ThemeProvider, Toaster } from '@lorewyrm/design-system';
import { AppCommandsProvider, isLocale, LocaleProvider, PlatformProvider } from '@lorewyrm/shared/character-sheet';
import type { CreatePluginHost } from '@lorewyrm/shared/rule-engine';

import { loadPreviewMessages } from './load-preview-messages';
import { createMemoryPlatform } from './memory-platform';
import { previewSchema } from './preview-address';
import { PreviewScreen } from './preview-screen';

function PreviewToaster() {
  const { t } = useLingui();

  return <Toaster regionLabel={t`Notifications`} closeLabel={t`Dismiss`} />;
}

export function PreviewApp({ createPluginHost }: { createPluginHost: CreatePluginHost }) {
  const [platform] = useState(createMemoryPlatform);
  const [router] = useState(() =>
    createBrowserRouter([{ path: '*', element: <PreviewScreen createPluginHost={createPluginHost} /> }]),
  );
  const [initialLocale] = useState(() => {
    const language = previewSchema.language.read(new URLSearchParams(window.location.search));
    return isLocale(language) ? language : undefined;
  });

  return (
    <PlatformProvider platform={platform}>
      <ThemeProvider>
        <LocaleProvider initial={initialLocale} loadMessages={loadPreviewMessages}>
          <AppCommandsProvider>
            <RouterProvider router={router} />
          </AppCommandsProvider>
          <PreviewToaster />
        </LocaleProvider>
      </ThemeProvider>
    </PlatformProvider>
  );
}
