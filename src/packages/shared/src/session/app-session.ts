import type { AccountUser } from '../account/account-user';
import type { Locale } from '../i18n/locale';

export type AppSession = {
  user: AccountUser | null;
  isLoading: boolean;
  signIn: (locale: Locale) => void;
  signOut: () => void;
};
