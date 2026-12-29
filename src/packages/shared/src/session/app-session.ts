import type { AccountUser } from '../account/account-user';
import type { Locale } from '../i18n/locale';

// "isOffline" when nothing answered at all, not when the server answered with an error
export type Unreachable = { isOffline: boolean; retry: () => void };

export type AppSession = {
  user: AccountUser | null;
  isLoading: boolean;
  signIn: (locale: Locale) => void;
  signOut: () => void;
  // Set while the server cannot say who is signed in
  unreachable?: Unreachable;
};
