import { useEffect, useEffectEvent } from 'react';

import { hasCommandModifier } from '../platform/shortcut';
import type { SideTool } from './side-tool';
import { isKeepingEscape, sideToolPanelId } from './side-tool-elements';

// A popover has the role of a dialog too, but leaves the page usable
const popoverSelector = '[data-radix-popper-content-wrapper]';

function hasOtherDialog(): boolean {
  const dialogs = document.querySelectorAll('[role="dialog"], [role="alertdialog"]');

  return Array.from(dialogs).some((dialog) => dialog.id !== sideToolPanelId && !dialog.closest(popoverSelector));
}

export function useSideToolShortcuts(tools: readonly SideTool[], openTool: (toolId: string) => void) {
  const openOfKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.isComposing || event.altKey || event.shiftKey || !hasCommandModifier(event)) {
      return;
    }
    const tool = tools.find(({ shortcut }) => shortcut === event.key.toLowerCase());

    // Such an element, like a terminal, needs the keys for itself
    if (!tool || isKeepingEscape(event.target)) {
      return;
    }
    // Also in a dialog, or the browser answers, like Chrome with its downloads
    event.preventDefault();

    if (!event.repeat && !hasOtherDialog()) {
      openTool(tool.id);
    }
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => openOfKey(event);

    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, []);
}
