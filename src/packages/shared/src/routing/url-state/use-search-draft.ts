import { useEffect, useState } from 'react';

const searchDelay = 250;

export function useSearchDraft(value: string, onSubmit: (value: string) => void) {
  const [draft, setDraft] = useState(value);
  const [known, setKnown] = useState(value);
  const [pending, setPending] = useState<readonly string[]>([]);

  if (value !== known) {
    const submitted = pending.lastIndexOf(value);
    setKnown(value);
    setPending(submitted < 0 ? [] : pending.slice(submitted + 1));
    if (submitted < 0 && value !== draft.trim()) {
      setDraft(value);
    }
  }

  useEffect(() => {
    const search = draft.trim();
    if (search === value) {
      return;
    }

    const timer = setTimeout(() => {
      setPending((current) => [...current, search]);
      onSubmit(search);
    }, searchDelay);

    return () => clearTimeout(timer);
  }, [draft, value, onSubmit]);

  return [draft, setDraft] as const;
}
