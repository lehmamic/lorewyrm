import { useEffect, useState } from 'react';
import type { AccountUser } from '@dm-tool/shared';

type BffUser = {
  subject: string;
  displayName: string | null;
  email: string | null;
};

export type BffSession = {
  user: AccountUser | null;
  isLoading: boolean;
  signIn: () => void;
  signOut: () => void;
};

export function useBffSession(): BffSession {
  const [user, setUser] = useState<AccountUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    fetch('/bff/user', { credentials: 'same-origin', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          setUser(null);
          return;
        }
        const body = (await response.json()) as BffUser;
        setUser({ displayName: body.displayName ?? body.email ?? body.subject });
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setUser(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, []);

  return {
    user,
    isLoading,
    signIn: () => {
      const returnUrl = window.location.pathname + window.location.search;
      window.location.assign(`/bff/login?returnUrl=${encodeURIComponent(returnUrl)}`);
    },
    signOut: () => window.location.assign('/bff/logout'),
  };
}
