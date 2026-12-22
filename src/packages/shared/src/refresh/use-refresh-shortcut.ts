import { useEffect, useEffectEvent } from 'react';

import { isApplePlatform } from '../platform/is-apple-platform';

export function useRefreshShortcut(onShortcut: () => void) {
  const refresh = useEffectEvent(onShortcut);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const hasModifier = isApplePlatform() ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;

      if (
        event.defaultPrevented ||
        !hasModifier ||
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
