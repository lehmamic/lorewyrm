import { useLayoutEffect } from 'react';

import type { PreviewControls, PreviewReport, PreviewWindow, PreviewWorkflow } from './protocol';

export type PreviewOutcome = {
  view: string;
  failure: string | null;
  // null while something is loading.
  shown: { tabs: string[]; workflow: PreviewWorkflow | null } | null;
  controls: PreviewControls;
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

export function usePreviewReport({ view, failure, shown, controls }: PreviewOutcome) {
  const ready = shown && JSON.stringify({ ...shown, controls });

  useLayoutEffect(() => {
    if (failure !== null) {
      publishReport({ kind: 'failed', message: failure });
      return;
    }
    publishReport({ kind: 'loading' });
    if (ready === null) {
      return;
    }
    let isActive = true;
    void painted().then(() => {
      if (isActive) {
        const { tabs, workflow, controls } = JSON.parse(ready) as Extract<PreviewReport, { kind: 'ready' }>;
        publishReport({ kind: 'ready', tabs, workflow, controls });
      }
    });
    return () => {
      isActive = false;
    };
  }, [failure, ready, view]);
}
