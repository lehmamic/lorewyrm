import { useLayoutEffect } from 'react';

import type { PreviewReport, PreviewWindow } from './protocol';

export type PreviewOutcome = {
  view: string;
  failure: string | null;
  tabs: string[] | null;
};

export function publishReport(report: PreviewReport) {
  Object.assign(window, { lorewyrmPreview: report } satisfies PreviewWindow);
}

function twoFrames(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}

async function painted() {
  await twoFrames();
  await document.fonts.ready;
  await twoFrames();
}

export function usePreviewReport({ view, failure, tabs }: PreviewOutcome) {
  const shownTabs = tabs && JSON.stringify(tabs);

  useLayoutEffect(() => {
    if (failure !== null) {
      publishReport({ kind: 'failed', message: failure });
      return;
    }
    publishReport({ kind: 'loading' });
    if (shownTabs === null) {
      return;
    }
    let isActive = true;
    void painted().then(() => {
      if (isActive) {
        publishReport({ kind: 'ready', tabs: JSON.parse(shownTabs) as string[] });
      }
    });
    return () => {
      isActive = false;
    };
  }, [failure, shownTabs, view]);
}
