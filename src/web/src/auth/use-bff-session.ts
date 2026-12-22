import { useEffect, useState } from 'react';

import type { AccountUser, AppSession } from '@lorewyrm/shared';

import { loginUrl } from './login-url';

type BffUser = {
  subject: string;
  displayName: string | null;
  email: string | null;
};

export function useBffSession(): AppSession {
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
        setUser({ displayName: body.displayName ?? body.email ?? body.subject, email: body.email ?? undefined });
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
    signIn: (locale) => window.location.assign(loginUrl(locale)),
    signOut: () => window.location.assign('/bff/logout'),
  };
}
