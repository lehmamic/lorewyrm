import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

type Person = { displayName?: string | null; name?: string | null; email?: string | null };

export function usePersonName() {
  const { t } = useLingui();

  return useCallback((person: Person) => person.displayName ?? person.name ?? person.email ?? t`Unknown person`, [t]);
}
