import { useCallback, useEffect, useRef, useState } from 'react';

import type { CharacterDialog } from './character-dialog';

type HeadControl = 'pen' | 'menu';

export function useHeadDialog() {
  const [dialog, setDialog] = useState<CharacterDialog | null>(null);
  const controls = useRef<Record<HeadControl, HTMLElement | null>>({ pen: null, menu: null });
  const returnTo = useRef<HeadControl | null>(null);

  const open = useCallback((next: CharacterDialog, from: HeadControl) => {
    returnTo.current = from;
    setDialog(next);
  }, []);
  const close = useCallback(() => setDialog(null), []);

  // Two heads are mounted for one commit, so the ref of the leaving one must not clear the newer control.
  const attach = useCallback((control: HeadControl, element: HTMLElement | null) => {
    if (element) {
      controls.current[control] = element;
    }
  }, []);
  const penRef = useCallback((element: HTMLElement | null) => attach('pen', element), [attach]);
  const menuRef = useCallback((element: HTMLElement | null) => attach('menu', element), [attach]);

  useEffect(() => {
    if (!dialog && returnTo.current) {
      controls.current[returnTo.current]?.focus();
      returnTo.current = null;
    }
  }, [dialog]);

  return { dialog, open, close, penRef, menuRef };
}
