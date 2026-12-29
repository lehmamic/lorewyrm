import { useCallback, useEffect, useState } from 'react';

import type { AccountUser, AppSession, PlatformStorage } from '@lorewyrm/shared';

import { loginUrl } from './login-url';

type BffUser = {
  subject: string;
  displayName: string | null;
  email: string | null;
};

const Reach = { Answered: 'answered', ServerError: 'server-error', Offline: 'offline' } as const;
type Reach = (typeof Reach)[keyof typeof Reach];

type Session = { user: AccountUser | null; isLoading: boolean; reach: Reach };

export const signOutStorageKey = 'lorewyrm-signs-out';
const retryEvery = 5_000;
const signedOutStatuses = [401, 403];

async function loadUser(signal?: AbortSignal): Promise<Omit<Session, 'isLoading'>> {
  const response = await fetch('/bff/user', { credentials: 'same-origin', signal });
  if (signedOutStatuses.includes(response.status)) {
    return { user: null, reach: Reach.Answered };
  }
  if (!response.ok) {
    return { user: null, reach: Reach.ServerError };
  }
  const body = (await response.json()) as BffUser;
  const user = { displayName: body.displayName ?? body.email ?? body.subject, email: body.email ?? undefined };
  return { user, reach: Reach.Answered };
}

const findSession = (signal?: AbortSignal) => loadUser(signal).catch(() => ({ user: null, reach: Reach.Offline }));

export function useBffSession(storage: PlatformStorage): AppSession {
  const [session, setSession] = useState<Session>({ user: null, isLoading: true, reach: Reach.Answered });
  const isUnreachable = session.reach !== Reach.Answered;
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    void findSession(controller.signal).then((found) => {
      if (controller.signal.aborted) {
        return;
      }
      if (found.user && storage.get(signOutStorageKey)) {
        window.location.assign('/bff/logout');
        return;
      }
      if (!found.user && found.reach === Reach.Answered) {
        storage.remove(signOutStorageKey);
      }
      setSession({ ...found, isLoading: false });
    });

    return () => controller.abort();
  }, [attempt, storage]);

  const askAgain = useCallback(() => setAttempt((current) => current + 1), []);
  const retry = useCallback(() => {
    setSession((current) => ({ ...current, isLoading: true }));
    askAgain();
  }, [askAgain]);

  useEffect(() => {
    if (!isUnreachable) {
      return undefined;
    }
    window.addEventListener('online', retry);
    // The browser gives no event when only the server or the internet behind a network was away
    const timer = window.setInterval(() => navigator.onLine && askAgain(), retryEvery);
    return () => {
      window.removeEventListener('online', retry);
      window.clearInterval(timer);
    };
  }, [askAgain, isUnreachable, retry]);

  // The browser would show its own error page when the server does not answer
  const leaveFor = async (address: string) => {
    const { reach } = await findSession();
    if (reach !== Reach.Answered) {
      setSession({ user: null, isLoading: false, reach });
      return;
    }
    setSession((current) => ({ ...current, isLoading: false }));
    window.location.assign(address);
  };

  return {
    user: session.user,
    isLoading: session.isLoading,
    unreachable: isUnreachable ? { isOffline: session.reach === Reach.Offline, retry } : undefined,
    signIn: (locale) => {
      storage.remove(signOutStorageKey);
      setSession((current) => ({ ...current, isLoading: true }));
      void leaveFor(loginUrl(locale));
    },
    signOut: () => {
      // Kept until the server has ended the session, also when the app is closed meanwhile
      storage.set(signOutStorageKey, 'true');
      void leaveFor('/bff/logout');
    },
  };
}
