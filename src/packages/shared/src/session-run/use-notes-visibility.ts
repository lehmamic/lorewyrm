import { useCallback, useState } from 'react';

const storageKey = 'dm-tool-session-notes';
const hidden = 'hidden';

function readVisibility(): boolean {
  try {
    return window.localStorage.getItem(storageKey) !== hidden;
  } catch {
    return true;
  }
}

export function useNotesVisibility(): [boolean, (isVisible: boolean) => void] {
  const [isVisible, setIsVisible] = useState(readVisibility);
  const change = useCallback((next: boolean) => {
    setIsVisible(next);
    try {
      window.localStorage.setItem(storageKey, next ? 'visible' : hidden);
    } catch {
      return;
    }
  }, []);

  return [isVisible, change];
}
