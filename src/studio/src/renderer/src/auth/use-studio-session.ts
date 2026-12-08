import { useCallback, useEffect, useState } from 'react';
import type { AccountUser } from '@dm-tool/shared';

export type StudioSession = {
  user: AccountUser | null;
  isLoading: boolean;
  signIn: () => void;
  signOut: () => void;
};

export function useStudioSession(): StudioSession {
  const [user, setUser] = useState<AccountUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    window.studio.auth
      .user()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setIsLoading(false));
  }, []);

  const signIn = useCallback(() => {
    setIsLoading(true);
    window.studio.auth
      .signIn()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setIsLoading(false));
  }, []);

  const signOut = useCallback(() => {
    window.studio.auth.signOut().finally(() => setUser(null));
  }, []);

  return { user, isLoading, signIn, signOut };
}
