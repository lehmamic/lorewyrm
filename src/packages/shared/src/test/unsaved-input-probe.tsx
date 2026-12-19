import { useEffect } from 'react';

import { type UnsavedInput, useUnsavedInput } from '../app-steering/unsaved-input-context';

export function createUnsavedInputProbe() {
  let unsavedInput: UnsavedInput | null = null;

  function Probe() {
    const current = useUnsavedInput();
    useEffect(() => {
      unsavedInput = current;
    }, [current]);
    return null;
  }

  return { probe: <Probe />, hasUnsavedInput: () => unsavedInput?.exists() ?? false };
}
