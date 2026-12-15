import { createContext, type ReactNode, useContext } from 'react';

import type { AccountUser } from '../account/account-user';

export type SignedInSession = {
  user: AccountUser;
  signOut: () => void;
};

const SessionContext = createContext<SignedInSession | null>(null);

export function SessionProvider({ session, children }: { session: SignedInSession; children: ReactNode }) {
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

export function useSession(): SignedInSession {
  const context = useContext(SessionContext);

  if (!context) {
    throw new Error('useSession must be used inside a SessionProvider');
  }

  return context;
}
