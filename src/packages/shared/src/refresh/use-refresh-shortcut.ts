import { useEffect, useEffectEvent } from 'react';

import { hasCommandModifier } from '../platform/shortcut';

export function useRefreshShortcut(onShortcut: () => void) {
  const refresh = useEffectEvent(onShortcut);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        !hasCommandModifier(event) ||
        event.altKey ||
        event.shiftKey ||
        event.isComposing ||
        event.key.toLowerCase() !== 'r'
      ) {
        return;
      }

      event.preventDefault();

      if (!event.repeat) {
        refresh();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
