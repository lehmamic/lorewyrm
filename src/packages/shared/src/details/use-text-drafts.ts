import { useCallback, useState } from 'react';

import { useAnnounceUnsavedInput } from '../app-steering/unsaved-input-context';
import { useErrorToast } from '../feedback/use-error-toast';

export type Draft<T> = { base: T; value: T };
export type TextDraft = Draft<string>;

export type Drafts<T> = {
  drafts: ReadonlyMap<string, Draft<T>>;
  saving: ReadonlySet<string>;
  focusing: string | null;
  edit: (id: string, value: T) => void;
  changeDraft: (id: string, value: T) => void;
  cancel: (id: string) => void;
  focusTaken: () => void;
  // The draft stays unless it is stored, and what was typed meanwhile stays in any case
  save: (id: string, store: (value: T) => Promise<boolean>) => Promise<void>;
};
export type TextDrafts = Drafts<string>;

function without<T>(map: ReadonlyMap<string, T>, key: string): Map<string, T> {
  const next = new Map(map);
  next.delete(key);
  return next;
}

export function useDrafts<T>(isSame: (left: T, right: T) => boolean): Drafts<T> {
  const showError = useErrorToast();
  const [drafts, setDrafts] = useState<ReadonlyMap<string, Draft<T>>>(new Map());
  const [saving, setSaving] = useState<ReadonlySet<string>>(new Set());
  const [focusing, setFocusing] = useState<string | null>(null);
  useAnnounceUnsavedInput([...drafts.values()].some(({ base, value }) => !isSame(base, value)));

  const save = async (id: string, store: (value: T) => Promise<boolean>) => {
    const draft = drafts.get(id);
    if (!draft || saving.has(id)) {
      return;
    }
    setSaving((current) => new Set(current).add(id));
    try {
      if (await store(draft.value)) {
        setDrafts((current) => {
          const latest = current.get(id);
          return !latest || isSame(latest.value, draft.value)
            ? without(current, id)
            : new Map(current).set(id, { base: draft.value, value: latest.value });
        });
      }
    } catch (error) {
      showError(error);
    } finally {
      setSaving((current) => new Set([...current].filter((other) => other !== id)));
    }
  };

  const edit = useCallback((id: string, value: T) => {
    setDrafts((current) => (current.has(id) ? current : new Map(current).set(id, { base: value, value })));
    setFocusing(id);
  }, []);
  const changeDraft = useCallback(
    (id: string, value: T) =>
      setDrafts((current) => {
        const draft = current.get(id);
        return draft ? new Map(current).set(id, { ...draft, value }) : current;
      }),
    [],
  );
  const cancel = useCallback((id: string) => setDrafts((current) => without(current, id)), []);
  const focusTaken = useCallback(() => setFocusing(null), []);

  return { drafts, saving, focusing, edit, changeDraft, cancel, focusTaken, save };
}

export const useTextDrafts = (): TextDrafts => useDrafts<string>(Object.is);
