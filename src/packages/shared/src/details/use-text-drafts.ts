import { useCallback, useState } from 'react';

import { useAnnounceUnsavedInput } from '../app-steering/unsaved-input-context';
import { useErrorToast } from '../feedback/use-error-toast';

export type TextDraft = { base: string; text: string };

export type TextDrafts = {
  drafts: ReadonlyMap<string, TextDraft>;
  saving: ReadonlySet<string>;
  focusing: string | null;
  edit: (id: string, value: string) => void;
  changeDraft: (id: string, text: string) => void;
  cancel: (id: string) => void;
  focusTaken: () => void;
  // The draft stays unless the text is stored, and what was typed meanwhile stays in any case
  save: (id: string, store: (text: string) => Promise<boolean>) => Promise<void>;
};

function without<T>(map: ReadonlyMap<string, T>, key: string): Map<string, T> {
  const next = new Map(map);
  next.delete(key);
  return next;
}

export function useTextDrafts(): TextDrafts {
  const showError = useErrorToast();
  const [drafts, setDrafts] = useState<ReadonlyMap<string, TextDraft>>(new Map());
  const [saving, setSaving] = useState<ReadonlySet<string>>(new Set());
  const [focusing, setFocusing] = useState<string | null>(null);
  useAnnounceUnsavedInput([...drafts.values()].some(({ base, text }) => base !== text));

  const save = async (id: string, store: (text: string) => Promise<boolean>) => {
    const draft = drafts.get(id);
    if (!draft || saving.has(id)) {
      return;
    }
    setSaving((current) => new Set(current).add(id));
    try {
      if (await store(draft.text)) {
        setDrafts((current) => {
          const latest = current.get(id);
          return !latest || latest.text === draft.text
            ? without(current, id)
            : new Map(current).set(id, { base: draft.text, text: latest.text });
        });
      }
    } catch (error) {
      showError(error);
    } finally {
      setSaving((current) => new Set([...current].filter((other) => other !== id)));
    }
  };

  const edit = useCallback((id: string, value: string) => {
    setDrafts((current) => (current.has(id) ? current : new Map(current).set(id, { base: value, text: value })));
    setFocusing(id);
  }, []);
  const changeDraft = useCallback(
    (id: string, text: string) =>
      setDrafts((current) => {
        const draft = current.get(id);
        return draft ? new Map(current).set(id, { ...draft, text }) : current;
      }),
    [],
  );
  const cancel = useCallback((id: string) => setDrafts((current) => without(current, id)), []);
  const focusTaken = useCallback(() => setFocusing(null), []);

  return { drafts, saving, focusing, edit, changeDraft, cancel, focusTaken, save };
}
