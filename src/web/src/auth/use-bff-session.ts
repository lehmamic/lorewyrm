import { useCallback, useEffect, useState } from 'react';

import type { AccountUser, AppSession, PlatformStorage } from '@lorewyrm/shared';

import { loginUrl } from './login-url';

type BffUser = {
  subject: string;
  displayName: string | null;
  email: string | null;
};

type Session = { user: AccountUser | null; isLoading: boolean; isUnreachable: boolean };

export const signOutStorageKey = 'lorewyrm-signs-out';
const retryEvery = 30_000;
const signedOutStatuses = [401, 403];

async function loadUser(signal?: AbortSignal): Promise<Omit<Session, 'isLoading'>> {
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

const findSession = (signal?: AbortSignal) => loadUser(signal).catch(() => ({ user: null, isUnreachable: true }));

export function useBffSession(storage: PlatformStorage): AppSession {
  const [session, setSession] = useState<Session>({ user: null, isLoading: true, isUnreachable: false });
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
      if (!found.user && !found.isUnreachable) {
        storage.remove(signOutStorageKey);
      }
      setSession({ ...found, isLoading: false });
    });

    return () => controller.abort();
  }, [attempt, storage]);

  const retry = useCallback(() => {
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

  // The browser would show its own error page when the server does not answer
  const leaveFor = async (address: string) => {
    const { isUnreachable } = await findSession();
    if (isUnreachable) {
      setSession({ user: null, isLoading: false, isUnreachable });
      return;
    }
    setSession((current) => ({ ...current, isLoading: false }));
    window.location.assign(address);
  };

  return {
    user: session.user,
    isLoading: session.isLoading,
    unreachable: session.isUnreachable ? { retry } : undefined,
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
