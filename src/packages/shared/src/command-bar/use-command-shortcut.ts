import { useEffect } from 'react';

export function useCommandShortcut(onToggle: () => void) {
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      const hasModifier = event.metaKey !== event.ctrlKey;

      if (hasModifier && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'p') {
        event.preventDefault();
        onToggle();
      }
    };

    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [onToggle]);
}

export function commandShortcutLabel(): string {
  return /mac|iphone|ipad/i.test(navigator.userAgent) ? '\u2318P' : 'Ctrl P';
}
