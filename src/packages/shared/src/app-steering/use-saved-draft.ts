import { type Dispatch, type SetStateAction, useState } from 'react';

import { useAnnounceUnsavedInput } from './unsaved-input-context';

export function useSavedDraft<T>(loaded: T): [draft: T, setDraft: Dispatch<SetStateAction<T>>, markSaved: () => void] {
  const loadedText = JSON.stringify(loaded);
  const [draft, setDraft] = useState(loaded);
  const [baseline, setBaseline] = useState({ loaded: loadedText, saved: loadedText });
  const draftText = JSON.stringify(draft);

  if (baseline.loaded !== loadedText) {
    setBaseline({ loaded: loadedText, saved: loadedText });
    if (draftText === baseline.saved) {
      setDraft(loaded);
    }
  }

  useAnnounceUnsavedInput(draftText !== baseline.saved);

  return [draft, setDraft, () => setBaseline((current) => ({ ...current, saved: draftText }))];
}
