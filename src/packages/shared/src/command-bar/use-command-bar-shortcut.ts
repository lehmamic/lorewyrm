import { useEffect } from 'react';

import { hasCommandModifier } from '../platform/shortcut';

export function useCommandBarShortcut(onShortcut: (withCommands: boolean) => void) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!hasCommandModifier(event) || event.altKey || event.isComposing || event.key.toLowerCase() !== 'p') {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      if (!event.repeat) {
        onShortcut(event.shiftKey);
      }
    };

    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, [onShortcut]);
}
