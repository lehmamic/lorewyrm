import { useLayoutEffect, useRef } from 'react';

import type { PreviewActions, PreviewWindow } from './protocol';
import { publishReport } from './use-preview-report';

export function usePreviewActions(actions: PreviewActions) {
  const latest = useRef(actions);
  useLayoutEffect(() => {
    latest.current = actions;
  });

  useLayoutEffect(() => {
    const published: PreviewActions = {
      show: (view) => {
        publishReport({ kind: 'loading' });
        latest.current.show(view);
      },
      queueDice: (totals) => latest.current.queueDice(totals),
      output: () => latest.current.output(),
    };
    Object.assign(window, { lorewyrmPreviewActions: published } satisfies PreviewWindow);
    return () => void delete (window as PreviewWindow & Window).lorewyrmPreviewActions;
  }, []);
}
