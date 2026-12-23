import { useCallback, useEffect, useState } from 'react';

import type { AccountUser, AppSession, Locale } from '@lorewyrm/shared';

export function useStudioSession(): AppSession {
  const [user, setUser] = useState<AccountUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    window.studio.auth
      .user()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setIsLoading(false));
  }, []);

  const signIn = useCallback((locale: Locale) => {
    setIsLoading(true);
    window.studio.auth
      .signIn(locale)
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setIsLoading(false));
  }, []);

  const signOut = useCallback(() => {
    window.studio.auth
      .signOut()
      .catch((error: unknown) => console.error('Sign-out failed', error))
      .finally(() => setUser(null));
  }, []);

  return { user, isLoading, signIn, signOut };
}
