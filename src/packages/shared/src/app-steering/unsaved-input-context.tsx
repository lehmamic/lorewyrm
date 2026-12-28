import { createContext, type ReactNode, useContext, useInsertionEffect, useState } from 'react';

export type UnsavedInput = {
  announce: () => () => void;
  exists: () => boolean;
};

const UnsavedInputContext = createContext<UnsavedInput | null>(null);

function createUnsavedInput(): UnsavedInput {
  const announced = new Set<symbol>();

  return {
    announce: () => {
      const token = Symbol('unsaved input');
      announced.add(token);
      return () => announced.delete(token);
    },
    exists: () => announced.size > 0,
  };
}

export function UnsavedInputProvider({ children }: { children: ReactNode }) {
  const [unsavedInput] = useState(createUnsavedInput);

  return <UnsavedInputContext value={unsavedInput}>{children}</UnsavedInputContext>;
}

export function useUnsavedInput(): UnsavedInput | null {
  return useContext(UnsavedInputContext);
}

export function useAnnounceUnsavedInput(isDirty: boolean) {
  const unsavedInput = useUnsavedInput();

  // Other effects stop in a hidden Activity, but its input is still unsaved and its save can still end
  useInsertionEffect(() => (isDirty ? unsavedInput?.announce() : undefined), [isDirty, unsavedInput]);
}

export function useAnnounceUnsavedDraft(draft: unknown): () => void {
  const current = JSON.stringify(draft);
  const [saved, setSaved] = useState(current);
  useAnnounceUnsavedInput(current !== saved);

  return () => setSaved(current);
}
