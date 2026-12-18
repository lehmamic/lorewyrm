import { useEffect, useState } from 'react';

import { useDebouncedValue } from '../books/use-debounced-value';

const searchDelay = 250;

export function useSearchDraft(value: string, onSubmit: (value: string) => void) {
  const [draft, setDraft] = useState(value);
  const [known, setKnown] = useState(value);
  const debounced = useDebouncedValue(draft, searchDelay);

  if (value !== known) {
    setKnown(value);
    if (value !== draft.trim()) {
      setDraft(value);
    }
  }

  useEffect(() => {
    if (debounced === draft && debounced.trim() !== value) {
      onSubmit(debounced.trim());
    }
  }, [debounced, draft, value, onSubmit]);

  return [draft, setDraft] as const;
}
