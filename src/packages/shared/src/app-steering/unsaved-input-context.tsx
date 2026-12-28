import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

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

export function KeepUnsavedInput({ isShown, children }: { isShown: boolean; children: ReactNode }) {
  const outer = useContext(UnsavedInputContext);
  const isHidden = useRef(!isShown);
  const hasHiddenInput = useRef(false);
  const kept = useMemo(
    (): UnsavedInput | null =>
      outer && {
        announce: () => {
          const release = outer.announce();
          return () => {
            hasHiddenInput.current ||= isHidden.current;
            release();
          };
        },
        exists: outer.exists,
      },
    [outer],
  );

  useLayoutEffect(() => {
    isHidden.current = !isShown;
  }, [isShown]);

  useEffect(() => {
    if (isShown) {
      hasHiddenInput.current = false;
      return undefined;
    }
    return hasHiddenInput.current ? outer?.announce() : undefined;
  }, [isShown, outer]);

  return <UnsavedInputContext value={kept}>{children}</UnsavedInputContext>;
}

export function useUnsavedInput(): UnsavedInput | null {
  return useContext(UnsavedInputContext);
}

export function useAnnounceUnsavedInput(isDirty: boolean) {
  const unsavedInput = useUnsavedInput();

  useEffect(() => (isDirty ? unsavedInput?.announce() : undefined), [isDirty, unsavedInput]);
}

export function useAnnounceUnsavedDraft(draft: unknown): () => void {
  const current = JSON.stringify(draft);
  const [saved, setSaved] = useState(current);
  useAnnounceUnsavedInput(current !== saved);

  return () => setSaved(current);
}
