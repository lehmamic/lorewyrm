import { useCallback, useEffect, useRef, useState } from 'react';

import type { AccountUser, AppSession } from '@lorewyrm/shared';

import { loginUrl } from './login-url';

type BffUser = {
  subject: string;
  displayName: string | null;
  email: string | null;
};

type Session = { user: AccountUser | null; isLoading: boolean; isUnreachable: boolean };

const retryEvery = 30_000;
const signedOutStatuses = [401, 403];

async function loadUser(signal: AbortSignal): Promise<Omit<Session, 'isLoading'>> {
  const response = await fetch('/bff/user', { credentials: 'same-origin', signal });
  if (signedOutStatuses.includes(response.status)) {
    return { user: null, isUnreachable: false };
  }
  if (!response.ok) {
    return { user: null, isUnreachable: true };
  }
  const body = (await response.json()) as BffUser;
  const user = { displayName: body.displayName ?? body.email ?? body.subject, email: body.email ?? undefined };
  return { user, isUnreachable: false };
}

export function useBffSession(): AppSession {
  const [session, setSession] = useState<Session>({ user: null, isLoading: true, isUnreachable: false });
  const [attempt, setAttempt] = useState(0);
  const wantsSignOut = useRef(false);

  useEffect(() => {
    const controller = new AbortController();

    void loadUser(controller.signal)
      .catch(() => ({ user: null, isUnreachable: true }))
      .then((loaded) => {
        if (!controller.signal.aborted) {
          setSession({ ...loaded, isLoading: false });
        }
      });

    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => {
    if (wantsSignOut.current) {
      if (navigator.onLine) {
        window.location.assign('/bff/logout');
      }
      return;
    }
    setSession((current) => ({ ...current, isLoading: true }));
    setAttempt((current) => current + 1);
  }, []);

  useEffect(() => {
    if (!session.isUnreachable) {
      return undefined;
    }
    window.addEventListener('online', retry);
    // A server that is down gives no event when it is back
    const timer = window.setInterval(() => navigator.onLine && retry(), retryEvery);
    return () => {
      window.removeEventListener('online', retry);
      window.clearInterval(timer);
    };
  }, [retry, session.isUnreachable]);

  const showUnreachable = () => setSession({ user: null, isLoading: false, isUnreachable: true });

  return {
    user: session.user,
    isLoading: session.isLoading,
    unreachable: session.isUnreachable ? { retry } : undefined,
    // Without a connection the browser would show its own error page
    signIn: (locale) => {
      if (navigator.onLine) {
        window.location.assign(loginUrl(locale));
      } else {
        showUnreachable();
      }
    },
    signOut: () => {
      if (navigator.onLine) {
        window.location.assign('/bff/logout');
      } else {
        wantsSignOut.current = true;
        showUnreachable();
      }
    },
  };
}
