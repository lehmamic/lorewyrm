import { useState } from 'react';

import type { ItemsContent } from '../sheet-content';
import { useSheetPlay } from '../sheet-play';
import type { HoldingChange } from './holding-patches';

// Why: a change shows on the sheet before it is saved, the dialog keeps the money of the moment of paying meanwhile.
export function useChange(content: ItemsContent, onSaved: () => void) {
  const play = useSheetPlay();
  const [saving, setSaving] = useState<ItemsContent | null>(null);

  const run = (title: string, change: HoldingChange | null) => {
    if (!change || !play) {
      return;
    }
    setSaving(content);
    void play
      .changeWithUndo({ title, patch: change.patch, undoPatch: change.undoPatch })
      .then((isSaved) => (isSaved ? onSaved() : setSaving(null)));
  };

  return { content: saving ?? content, isSaving: saving !== null, isFrozen: play?.isFrozen ?? true, run };
}
