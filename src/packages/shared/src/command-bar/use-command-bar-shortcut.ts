import { useEffect } from 'react';

export function isApplePlatform(): boolean {
  return /mac|iphone|ipad/i.test(navigator.platform);
}

export function useCommandBarShortcut(onShortcut: (withCommands: boolean) => void) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const hasModifier = isApplePlatform() ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;

      if (!hasModifier || event.altKey || event.isComposing || event.key.toLowerCase() !== 'p') {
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
